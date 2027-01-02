'use client';

import Link from 'next/link';
import { Bell, Menu, Search } from 'lucide-react';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { NotificationDrawer } from '@/components/notifications/NotificationDrawer';
import { SideMenu } from './SideMenu';

export function Header() {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');
  const pathname = usePathname();
  const [menuAt, setMenuAt] = useState('');

  // Reader punya toolbar sendiri
  if (pathname.startsWith('/chapter/') || pathname === '/unduhan/baca') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchOpen(false);
    router.push(`/komik?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMenuAt(pathname)}
              aria-label="Buka menu"
              aria-expanded={menuAt === pathname}
              className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:text-text"
            >
              <Menu className="h-5 w-5" />
            </button>
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="relative h-9 w-9 overflow-hidden rounded-full border border-primary/40 bg-black shadow-[0_0_12px_rgb(var(--primary)/0.35)]">
              <img
                src="/icons/logo.png"
                alt="Leviathan"
                className="h-full w-full object-cover mix-blend-lighten"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-wide text-text">
                Leviathan
              </span>
              <span className="rounded border border-primary/30 bg-primary/20 px-1.5 py-0.5 text-[0.625rem] font-semibold uppercase tracking-wider text-primary-light">
                Beta
              </span>
            </div>
          </Link>
          </div>

          <div className="flex items-center gap-1.5">
            {/* /komik sudah punya kolom cari sendiri */}
            {pathname !== '/komik' && (
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="Cari komik"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-muted transition hover:border-border hover:bg-surface hover:text-text"
              >
                <Search className="h-5 w-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Notifikasi"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-muted transition hover:border-border hover:bg-surface hover:text-text"
            >
              <Bell className="h-5 w-5" />
            </button>

          </div>
        </div>

        {searchOpen && pathname !== '/komik' && (
          <div className="border-t border-border bg-surface/95 px-4 py-2.5">
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-5xl items-center gap-2"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul manhwa, manga, atau manhua..."
                autoFocus
                className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
              >
                Cari
              </button>
            </form>
          </div>
        )}
      </header>

      {/* di luar <header>: backdrop-blur bikin elemen fixed di dalamnya terpotong */}
      {menuAt === pathname && <SideMenu onClose={() => setMenuAt('')} />}

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
      />
    </>
  );
}