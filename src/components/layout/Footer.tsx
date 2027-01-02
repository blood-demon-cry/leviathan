'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Footer() {
  const path = usePathname();
  if (path.startsWith('/chapter/') || path === '/unduhan/baca') return null;

  return (
    <footer className="mt-10 border-t border-border bg-surface/50 pb-24 pt-8">
      <div className="mx-auto max-w-5xl px-4">
        <div>
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 overflow-hidden rounded-full border border-primary/40 bg-black">
                <img
                  src="/icons/logo.png"
                  alt="Leviathan"
                  className="h-full w-full object-cover mix-blend-lighten"
                />
              </div>
              <span className="text-lg font-bold tracking-wide text-text">
                Leviathan
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Baca manga, manhwa, dan manhua terbaru dalam tampilan gelap yang
              bersih tanpa iklan.
            </p>
          </div>
        </div>

        <p className="mt-8 border-t border-border/60 pt-4 text-xs text-muted">
          © {new Date().getFullYear()} Leviathan. <Link href="/privasi" className="underline">Kebijakan Privasi</Link>
        </p>
      </div>
    </footer>
  );
}