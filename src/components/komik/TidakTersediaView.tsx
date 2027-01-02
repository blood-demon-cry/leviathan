'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { simpanBlacklist } from '@/lib/blacklistClient';

/** `kunci` hanya diisi untuk judul 18+, supaya kartunya ikut diblur. */
export function TidakTersediaView({ kunci }: { kunci?: string }) {
  useEffect(() => {
    if (kunci) simpanBlacklist(kunci);
  }, [kunci]);

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
      <p className="text-base font-semibold text-text">Komik tidak tersedia</p>
      <p className="mt-1.5 text-sm text-muted">Judul ini tidak bisa dibuka di Leviathan.</p>
      <Link
        href="/komik"
        className="mt-4 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
      >
        Balik ke Daftar Komik
      </Link>
    </div>
  );
}
