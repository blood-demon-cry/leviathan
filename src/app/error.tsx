'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Leviathan route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-surface px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-lg font-bold text-text">
        Ada kendala saat memuat halaman
      </h1>
      <p className="mt-1.5 max-w-sm break-words text-sm text-muted">
        {error.message || 'Terjadi kesalahan tak terduga.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </button>
        <Link
          href="/"
          className="rounded-xl border border-border bg-bg px-5 py-2.5 text-sm font-semibold text-text transition hover:border-primary/40"
        >
          Ke Beranda
        </Link>
      </div>
    </div>
  );
}