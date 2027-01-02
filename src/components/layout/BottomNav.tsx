'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  LayoutGrid,
  MessageSquare,
  User,
  Headphones,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Home', icon: LayoutGrid },
  { href: '/komik', label: 'Komik', icon: BookOpen },
  { href: '/room', label: 'Room', icon: Headphones },
  { href: '/pustaka', label: 'Pustaka', icon: Bookmark },
  { href: '/komunitas', label: 'Komunitas', icon: MessageSquare },
  { href: '/profil', label: 'Profil', icon: User },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  // Sembunyikan bottom nav saat di halaman reader chapter
  if (pathname.startsWith('/chapter/') || pathname === '/unduhan/baca') return null;

  return (
    <nav className="fixed inset-x-0 bottom-3 z-40 px-3">
      <div className="mx-auto flex max-w-md items-center justify-around rounded-2xl border border-border bg-surface/95 px-2 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.65)] backdrop-blur-md">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === '/' ? pathname === '/' : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={`relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-0.5 py-1 text-[0.625rem] font-medium transition ${
                isActive ? 'text-primary-light' : 'text-muted hover:text-text'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
              {isActive && (
                <span className="absolute -bottom-1 h-0.5 w-6 rounded-full bg-primary shadow-[0_0_8px_#A855F7]" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}