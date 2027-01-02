'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AccountCard } from './AccountCard';
import { ProfilLengkap } from './ProfilLengkap';
import { useSession } from '@/lib/useSession';
import { getBookmarks, type BookmarkItem } from '@/lib/storage';
import { buildDetailHref } from '@/lib/utils';

export function ProfileHub() {
  const { user, ready } = useSession();
  const [items, setItems] = useState<BookmarkItem[]>([]);
  useEffect(() => { setItems(getBookmarks()); }, []);

  if (!ready) return <p className="py-10 text-center text-sm text-muted">Memuat profil…</p>;
  if (user) return <div className="mx-auto max-w-md"><ProfilLengkap key={user.id} id={user.id} /></div>;

  return (
    <div className="space-y-3">
      <AccountCard />
      {items.length ? items.map((b) => (
        <Link key={`${b.source}/${b.slug}`} href={buildDetailHref(b.source, b.slug)} className="block rounded-xl border border-border bg-surface p-3">
          <p className="truncate text-sm font-semibold text-text">{b.judul}</p>
          <p className="truncate text-xs text-muted">{b.chapterTerbaru}</p>
        </Link>
      )) : <p className="py-8 text-center text-sm text-muted">Belum ada bookmark.</p>}
    </div>
  );
}
