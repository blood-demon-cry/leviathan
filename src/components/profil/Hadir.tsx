'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

/** Menandai akun online, dan menghitung waktu baca selama halaman reader aktif dipakai. */
export function Hadir() {
  const { user } = useSession();
  const path = usePathname();
  const membaca = path.startsWith('/chapter/') || path === '/unduhan/baca';

  useEffect(() => {
    const db = getSupabaseBrowserClient();
    if (!db || !user) return;
    const lapor = () => {
      if (document.visibilityState === 'visible') db.rpc('hadir').then(() => {});
    };
    lapor();
    const t = setInterval(lapor, 120_000);
    document.addEventListener('visibilitychange', lapor);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', lapor);
    };
  }, [user]);

  useEffect(() => {
    const db = getSupabaseBrowserClient();
    if (!db || !user || !membaca) return;
    let gerak = Date.now();
    const sentuh = () => { gerak = Date.now(); };
    // Layar ditinggal tanpa sentuhan/gulir 3 menit tidak dihitung
    const catat = () => {
      if (document.visibilityState === 'visible' && Date.now() - gerak < 180_000) db.rpc('catat_waktu').then(() => {});
    };
    const acara = ['scroll', 'pointerdown', 'keydown'] as const;
    acara.forEach((a) => window.addEventListener(a, sentuh, { passive: true, capture: true }));
    catat();
    const t = setInterval(catat, 30_000);
    return () => {
      clearInterval(t);
      acara.forEach((a) => window.removeEventListener(a, sentuh, { capture: true }));
    };
  }, [user, membaca]);

  return null;
}
