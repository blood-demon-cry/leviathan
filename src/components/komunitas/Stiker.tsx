'use client';
import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ImageCropper, type CropRect } from '@/components/profil/ImageCropper';
import { ProfileBanner } from '@/components/profil/ProfileBanner';
import { Lembar } from '@/components/ui/Lembar';

export type Sticker = { path: string; crop: string | null };
const MAKS = 1024 * 1024;

export function GambarStiker({ db, s, className = 'h-36 w-36' }: { db: SupabaseClient; s: Sticker; className?: string }) {
  const url = db.storage.from('stickers').getPublicUrl(s.path).data.publicUrl;
  return <span className={`block overflow-hidden rounded-xl ${className}`}><ProfileBanner url={s.crop ? `${url}#c=${s.crop}` : url} /></span>;
}

const durasi = (file: File) => new Promise<number>((ok, gagal) => {
  const v = document.createElement('video');
  const url = URL.createObjectURL(file);
  v.onloadedmetadata = () => { URL.revokeObjectURL(url); ok(v.duration); };
  v.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Video tidak bisa dibaca.')); };
  v.src = url;
});

/** Tempel teks di bawah foto, lalu kecilkan sampai muat di batas storage. */
async function jadikan(blob: Blob, teks: string): Promise<Blob> {
  const img = await createImageBitmap(blob);
  for (const size of [512, 384, 256]) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0, size, size);
    if (teks) {
      g.font = `900 ${size / 8}px sans-serif`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = size / 40;
      g.strokeStyle = '#000';
      g.fillStyle = '#fff';
      g.strokeText(teks, size / 2, size * 0.94, size * 0.94);
      g.fillText(teks, size / 2, size * 0.94, size * 0.94);
    }
    // Browser tanpa encoder WebP otomatis menghasilkan PNG
    const out = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.9));
    if (out && out.size <= MAKS) return out;
  }
  throw new Error('Gambar terlalu besar untuk stiker.');
}

export function PanelStiker({ db, userId, onKirim, onTutup }: {
  db: SupabaseClient; userId: string; onKirim: (id: string) => void; onTutup: () => void;
}) {
  const [list, setList] = useState<(Sticker & { id: string })[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [foto, setFoto] = useState<Blob | null>(null);
  const [teks, setTeks] = useState('');
  const [kelola, setKelola] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState('');

  const muat = async () => {
    const { data, error } = await db.from('sticker_saves').select('stickers(id, path, crop)')
      .eq('user_id', userId).order('created_at', { ascending: false });
    if (error) return setPesan(error.message);
    setList((data as unknown as { stickers: Sticker & { id: string } }[]).map((r) => r.stickers));
  };
  useEffect(() => { muat(); }, []);

  const pilih = async (el: HTMLInputElement) => {
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    setPesan(''); setTeks(''); setFoto(null);
    if (list.length >= 50) return setPesan('Koleksi penuh (maksimal 50). Hapus dulu salah satu.');
    const video = f.type.startsWith('video/');
    if (video && !['video/mp4', 'video/webm'].includes(f.type)) return setPesan('Video harus MP4 atau WebM.');
    if ((video || f.type === 'image/gif') && f.size > MAKS) return setPesan('GIF dan video maksimal 1 MB.');
    if (f.size > 15 * MAKS) return setPesan('Foto maksimal 15 MB.');
    try {
      if (video && !((await durasi(f)) <= 5.5)) return setPesan('Video maksimal 5 detik.');
    } catch (e) { return setPesan((e as Error).message); }
    setFile(f);
  };

  const simpan = async (blob: Blob, rect?: CropRect) => {
    setBusy(true); setPesan('');
    const ext = blob.type.split('/')[1];
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const bucket = db.storage.from('stickers');
    const up = await bucket.upload(path, blob, { contentType: blob.type });
    if (up.error) { setBusy(false); return setPesan(up.error.message); }
    const { data, error } = await db.from('stickers').insert({ creator_id: userId, path, crop: rect?.join(',') ?? null }).select('id').single();
    if (error) { await bucket.remove([path]); setBusy(false); return setPesan(error.message); }
    const saved = await db.from('sticker_saves').insert({ user_id: userId, sticker_id: data.id });
    setBusy(false); setFoto(null);
    if (saved.error) return setPesan(saved.error.message);
    muat();
  };

  const buang = async (id: string) => {
    const { error } = await db.from('sticker_saves').delete().eq('user_id', userId).eq('sticker_id', id);
    if (error) setPesan(error.message); else muat();
  };

  const tombol = 'rounded-xl border border-border px-3 py-2 text-sm text-text';
  return (
    <>
      <Lembar judul={`Stiker Saya (${list.length}/50)`} onTutup={onTutup}>
        <div className="flex gap-2">
          <label className={`${tombol} cursor-pointer bg-primary font-semibold`}>
            Bikin stiker
            <input type="file" accept="image/*,video/mp4,video/webm" className="sr-only" disabled={busy} onChange={(e) => pilih(e.target)} />
          </label>
          <button type="button" className={tombol} aria-pressed={kelola} onClick={() => setKelola(!kelola)}>{kelola ? 'Selesai' : 'Kelola'}</button>
        </div>
        {foto && (
          <div className="space-y-2">
            <input value={teks} onChange={(e) => setTeks(e.target.value)} maxLength={20} placeholder="Teks di stiker (boleh kosong)"
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
            <button type="button" disabled={busy} className={tombol}
              onClick={() => jadikan(foto, teks.trim()).then((b) => simpan(b)).catch((e) => setPesan(e.message))}>Simpan stiker</button>
          </div>
        )}
        {busy && <p className="text-xs text-muted">Menyimpan...</p>}
        {pesan && <p className="text-xs text-rose-300">{pesan}</p>}
        <div className="grid grid-cols-4 gap-2">
          {list.map((s) => (
            <button key={s.id} type="button" aria-label={kelola ? 'Hapus dari koleksi' : 'Kirim stiker'} className="relative"
              onClick={() => (kelola ? buang(s.id) : onKirim(s.id))}>
              <GambarStiker db={db} s={s} className="aspect-square w-full" />
              {kelola && <span className="absolute right-0 top-0 rounded-full bg-black/80 px-2 text-sm text-white">×</span>}
            </button>
          ))}
        </div>
      </Lembar>
      {file && (
        <ImageCropper file={file} width={512} height={512} transparan
          keepOriginal={file.type === 'image/gif' || file.type.startsWith('video/')}
          onCancel={() => setFile(null)}
          onDone={(blob, rect) => { setFile(null); if (rect) simpan(blob, rect); else setFoto(blob); }} />
      )}
    </>
  );
}
