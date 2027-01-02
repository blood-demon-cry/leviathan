'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

type Riwayat = { currentEntry: { index: number } | null; entries: () => { url: string | null }[] };

/**
 * Tautan dari reader ke halaman detail komik tanpa menumpuk riwayat:
 * kalau halaman sebelumnya memang detail itu, mundur; selain itu, timpa halaman reader.
 */
export function TautanDetail({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const router = useRouter();
  return (
    <Link
      {...props}
      href={href}
      replace
      onClick={(e) => {
        const nav = (window as unknown as { navigation?: Riwayat }).navigation;
        const sebelum = nav?.currentEntry ? nav.entries()[nav.currentEntry.index - 1]?.url : null;
        if (sebelum && new URL(sebelum).pathname === new URL(href, window.location.origin).pathname) {
          e.preventDefault();
          router.back();
        }
      }}
    />
  );
}
