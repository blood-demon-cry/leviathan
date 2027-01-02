import Link from 'next/link';
import { Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
      <p className="text-5xl font-extrabold tracking-tight text-primary-light">
        404
      </p>
      <h1 className="mt-3 text-lg font-bold text-text">
        Halaman nggak ketemu
      </h1>
      <p className="mt-1.5 max-w-xs text-sm text-muted">
        Link mungkin udah berubah atau komik/chapter yang dicari nggak tersedia.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          <Home className="h-4 w-4" />
          Ke Beranda
        </Link>
        <Link
          href="/komik"
          className="rounded-xl border border-border bg-bg px-5 py-2.5 text-sm font-semibold text-text transition hover:border-primary/40"
        >
          Daftar Komik
        </Link>
      </div>
    </div>
  );
}