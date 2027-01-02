'use client';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FramedAvatar } from '@/components/profil/FramedAvatar';
import { OPEN_FRAME_PICKER } from '@/components/profil/FramePicker';
import { ImageCropper, type CropRect } from '@/components/profil/ImageCropper';
import { ProfileBanner } from '@/components/profil/ProfileBanner';
import { FRAMES } from '@/lib/qi';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

// GIF/video (banner maupun foto profil) tidak digambar ulang ke canvas, supaya tetap bergerak
const keepsOriginal = (file: File) => file.type === 'image/gif' || file.type.startsWith('video/');

export default function AkunPage() {
  const { user, ready } = useSession();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [frame, setFrame] = useState('none');
  const [msg, setMsg] = useState('');
  const [admin, setAdmin] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [crop, setCrop] = useState<{ column: 'avatar_url' | 'banner_url'; file: File } | null>(null);
  const db = getSupabaseBrowserClient();

  useEffect(() => {
    if (!db || !user) return;
    db.from('profiles').select('*').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setName(data.display_name ?? '');
      setUsername(data.username);
      setFrame(data.frame);
      setChosen(data.chosen_frame);
      setAdmin(data.role === 'admin' || data.role === 'super_admin');
      setAvatar(data.avatar_url);
      setBanner(data.banner_url);
    });
  }, [db, user]);

  if (!ready) return null;
  if (!db || !user) return <p className="py-10 text-center text-sm text-muted">Masuk dulu lewat halaman Profil.</p>;

  const update = async (patch: Record<string, string>) => {
    const { error } = await db.from('profiles').update(patch).eq('id', user.id);
    setMsg(error ? (error.code === '23505' ? 'Username sudah dipakai.' : error.message) : 'Tersimpan.');
  };

  const pick = (column: 'avatar_url' | 'banner_url', el: HTMLInputElement) => {
    const file = el.files?.[0];
    el.value = ''; // biar foto yang sama bisa dipilih lagi
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    if (isVideo && !['video/mp4', 'video/webm'].includes(file.type)) return setMsg('Video harus format MP4 atau WebM.');
    // GIF dan video diunggah apa adanya, jadi harus muat di batas storage
    if (keepsOriginal(file) && file.size > 5 * 1024 * 1024) return setMsg('GIF dan video maksimal 5 MB.');
    if (file.size > 15 * 1024 * 1024) return setMsg('Maksimal 15 MB.');
    setMsg('');
    setCrop({ column, file });
  };

  const upload = async (column: 'avatar_url' | 'banner_url', blob: Blob, rect?: CropRect) => {
    const ext = ({ 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' } as Record<string, string>)[blob.type] ?? 'jpg';
    const path = `${user.id}/${column}-${Date.now()}.${ext}`;
    const contentType = ext === 'jpg' ? 'image/jpeg' : blob.type;
    const { error } = await db.storage.from('profile-images').upload(path, blob, { contentType });
    setCrop(null);
    if (error) return setMsg(error.message);
    const publicUrl = db.storage.from('profile-images').getPublicUrl(path).data.publicUrl;
    const url = rect ? `${publicUrl}#c=${rect.join(',')}` : publicUrl;
    (column === 'avatar_url' ? setAvatar : setBanner)(url);
    await update({ [column]: url });
  };

  const input = 'w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text';
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold text-text">Akun</h1>
      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <label className="relative block aspect-[3/1] cursor-pointer bg-surface-elevated">
          {banner && <ProfileBanner url={banner} />}
          <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-1 text-xs text-white">Ganti banner</span>
          <input type="file" accept="image/*,video/mp4,video/webm" aria-label="Ganti banner" className="sr-only" onChange={(e) => pick('banner_url', e.target)} />
        </label>
        <label className="flex cursor-pointer items-center gap-3 p-4 text-sm text-text">
          <FramedAvatar url={avatar} name={name || username || '?'} frame={frame} className="h-24 w-24" />
          Ketuk untuk ganti foto atau video (maks. 5 MB)
          <input type="file" accept="image/*,video/mp4,video/webm" aria-label="Ganti foto profil" className="sr-only" onChange={(e) => pick('avatar_url', e.target)} />
        </label>
      </div>
      <div className="space-y-2 rounded-2xl border border-border bg-surface p-4">
        <p className="text-sm text-text">Bingkai</p>
        {!admin && !chosen && (
          <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_FRAME_PICKER))}
            className="w-full rounded-xl border border-primary py-2 text-sm font-semibold text-primary-light">
            Pilih bingkai gratismu
          </button>
        )}
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(FRAMES).filter(([f]) => admin || f !== 'heavenly').map(([f, label]) => {
            const locked = !admin && f !== 'none' && f !== chosen;
            return (
              <button key={f} type="button" disabled={locked} aria-pressed={frame === f} onClick={() => { setFrame(f); update({ frame: f }); }}
                className={`flex flex-col items-center gap-2 rounded-xl border p-2 text-xs text-muted ${frame === f ? 'border-primary bg-primary/10' : 'border-transparent'}`}>
                <span className="relative">
                  <FramedAvatar url={avatar} name={name || username || '?'} frame={f} still={frame !== f} />
                  {locked && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="rounded-full bg-black/75 p-1.5 text-white"><Lock size={16} aria-label="Terkunci" /></span>
                    </span>
                  )}
                </span>
                {label}
              </button>
            );
          })}
        </div>
      </div>
      {crop && (
        <ImageCropper file={crop.file} round={crop.column === 'avatar_url'}
          width={crop.column === 'avatar_url' ? 512 : 1500} height={crop.column === 'avatar_url' ? 512 : 500}
          keepOriginal={keepsOriginal(crop.file)}
          onCancel={() => setCrop(null)} onDone={(blob, rect) => upload(crop.column, blob, rect)} />
      )}
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Nama" className={input} />
      <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} maxLength={20} placeholder="Username" className={input} />
      <button type="button" onClick={() => username.length < 3 ? setMsg('Username minimal 3 karakter.') : update({ display_name: name.trim(), username })}
        className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-white">Simpan</button>
      {msg && <p className="text-center text-xs text-primary-light">{msg}</p>}
    </div>
  );
}
