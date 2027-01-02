'use client';
import { X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { FramedAvatar } from './FramedAvatar';
import { FRAMES } from '@/lib/qi';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

type Me = { username: string; avatar_url: string | null; role: string; chosen_frame: string | null };

// Muncul setelah login selama user belum memilih bingkai, kecuali di halaman baca.
// Tombol X menyembunyikannya (diingat per akun di perangkat ini); halaman Akun bisa membukanya lagi.
export const OPEN_FRAME_PICKER = 'open-frame-picker';
const dismissKey = (id: string) => `frame-picker-dismissed:${id}`;

export function FramePicker() {
  const { user } = useSession();
  const [me, setMe] = useState<Me | null>(null);
  const [pick, setPick] = useState('');
  const [error, setError] = useState('');

  const [loadError, setLoadError] = useState('');
  const [dismissed, setDismissed] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    if (!user) return;
    try { setDismissed(localStorage.getItem(dismissKey(user.id)) === '1'); } catch { setDismissed(false); }
    const open = () => {
      try { localStorage.removeItem(dismissKey(user.id)); } catch {}
      setDismissed(false);
    };
    window.addEventListener(OPEN_FRAME_PICKER, open);
    return () => window.removeEventListener(OPEN_FRAME_PICKER, open);
  }, [user]);

  useEffect(() => {
    setMe(null);
    setLoadError('');
    const db = getSupabaseBrowserClient();
    if (!db || !user) return;
    db.from('profiles').select('username, avatar_url, role, chosen_frame').eq('id', user.id).maybeSingle()
      .then(({ data, error }) => {
        // jangan ditelan: kalau kolom chosen_frame belum ada, popup tidak akan pernah muncul
        if (error) return setLoadError(error.message);
        setMe(data);
      });
  }, [user]);

  if (pathname.startsWith('/chapter/')) return null;

  if (user && loadError) {
    return (
      <p role="alert" className="fixed inset-x-4 bottom-24 z-[90] rounded-xl border border-rose-400/40 bg-surface p-3 text-center text-xs text-rose-300">
        Pilihan bingkai gagal dimuat: {loadError}
      </p>
    );
  }

  if (!user || !me || me.role !== 'user' || me.chosen_frame || dismissed) return null;

  const close = () => {
    try { localStorage.setItem(dismissKey(user.id), '1'); } catch {}
    setDismissed(true);
  };

  const save = async () => {
    const { error } = await getSupabaseBrowserClient()!.from('profiles').update({ chosen_frame: pick, frame: pick }).eq('id', user.id);
    if (error) return setError(error.message);
    window.location.reload();
  };

  return (
    <div role="dialog" aria-label="Pilih bingkai" className="fixed inset-0 z-[90] overflow-y-auto bg-black/95 p-5">
      <button type="button" onClick={close} aria-label="Tutup" className="absolute right-4 top-4 rounded-full border border-border bg-surface p-2 text-text">
        <X size={20} />
      </button>
      <div className="mx-auto max-w-sm space-y-4 pt-12">
        <h2 className="text-center text-lg font-bold text-text">Pilih bingkaimu</h2>
        <p className="text-center text-sm text-muted">Cuma bisa pilih satu. Bingkai lain akan terkunci.</p>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(FRAMES).filter(([f]) => f !== 'none' && f !== 'heavenly').map(([f, label]) => (
            <button key={f} type="button" aria-pressed={pick === f} onClick={() => setPick(f)}
              className={`flex flex-col items-center gap-3 rounded-2xl border p-4 text-sm text-text ${pick === f ? 'border-primary bg-primary/15' : 'border-border bg-surface'}`}>
              <FramedAvatar url={me.avatar_url} name={me.username} frame={f} className="h-20 w-20" />
              {label}
            </button>
          ))}
        </div>
        {error && <p className="text-center text-xs text-rose-300">{error}</p>}
        <button type="button" disabled={!pick} onClick={save} className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-white disabled:opacity-40">
          {pick ? `Ambil ${FRAMES[pick]}` : 'Pilih salah satu'}
        </button>
      </div>
    </div>
  );
}
