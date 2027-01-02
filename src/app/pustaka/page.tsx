'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Bookmark,
  List,
  Trash2,
} from 'lucide-react';
import { getProxiedImageUrl } from '@/lib/image';
import {
  getQueue,
  toggleQueue,
  type QueueItem,
} from '@/lib/storage';
import { Koleksi } from '@/components/pustaka/Koleksi';
import { Riwayat } from '@/components/pustaka/Riwayat';
import { TabKoleksi, type TabKey } from '@/components/pustaka/TabKoleksi';

function buildDetailHref(source: string, slug: string): string {
  return `/komik/${encodeURIComponent(source)}/${encodeURIComponent(slug)}`;
}

export default function PustakaPage() {
  const [tab, setTab] = useState<Exclude<TabKey, 'unduhan'>>('bookmark');
  const [mounted, setMounted] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    setQueue(getQueue());
    const minta = new URLSearchParams(window.location.search).get('tab');
    if (minta === 'riwayat' || minta === 'antrean') setTab(minta);
    setMounted(true);
  }, []);

  const handleRemoveQueue = (item: QueueItem) => {
    toggleQueue({
      source: item.source,
      slug: item.slug,
      judul: item.judul,
      cover: item.cover,
      tipe: item.tipe,
    });
    setQueue(getQueue());
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-text">Koleksi Saya</h1>
      </div>

      <TabKoleksi aktif={tab} onPilih={setTab} />

      {!mounted ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex gap-3 rounded-2xl border border-border bg-surface p-2.5"
            >
              <div className="h-24 w-16 animate-pulse rounded-xl bg-surface-elevated" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-4 w-2/3 animate-pulse rounded bg-surface-elevated" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-surface-elevated" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Tab Bookmark */}
          {tab === 'bookmark' && <Koleksi />}

          {/* Tab Riwayat */}
          {tab === 'riwayat' && <Riwayat />}

          {/* Tab Antrean */}
          {tab === 'antrean' &&
            (queue.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {queue.map((item) => (
                  <div
                    key={`${item.source}/${item.slug}`}
                    className="flex gap-3 rounded-2xl border border-border bg-surface p-2.5 transition hover:border-primary/40"
                  >
                    <Link
                      href={buildDetailHref(item.source, item.slug)}
                      className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-elevated"
                    >
                      {item.cover ? (
                        <img
                          src={getProxiedImageUrl(item.cover)}
                          alt={item.judul}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[0.625rem] text-muted">
                          No Cover
                        </div>
                      )}
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                      <div>
                        <Link
                          href={buildDetailHref(item.source, item.slug)}
                          className="line-clamp-2 text-sm font-semibold leading-snug text-text hover:text-primary-light"
                        >
                          {item.judul}
                        </Link>
                        {item.tipe && <p className="mt-1 text-xs text-muted">{item.tipe}</p>}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.6875rem] text-muted">
                          Ditambahkan {new Date(item.addedAt).toLocaleDateString('id-ID')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveQueue(item)}
                          aria-label={`Hapus ${item.judul} dari antrean`}
                          className="rounded-lg p-1.5 text-muted transition hover:bg-bg hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
                <List className="h-10 w-10 text-muted/60" />
                <p className="mt-3 text-base font-semibold text-text">
                  Antrean baca kosong
                </p>
                <p className="mt-1 max-w-xs text-sm text-muted">
                  Masukin komik yang mau lu baca nanti lewat tombol Antrean di
                  halaman detail.
                </p>
                <Link
                  href="/komik"
                  className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
                >
                  Jelajahi Komik
                </Link>
              </div>
            ))}
        </>
      )}

      <p className="pt-2 text-center text-[0.6875rem] text-muted">
        Data Pustaka saat ini disimpan di perangkat ini (localStorage).
      </p>
    </div>
  );
}