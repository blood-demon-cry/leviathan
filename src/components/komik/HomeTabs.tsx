'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { HomeResponse } from '@/types/comic';
import { ComicCard } from './ComicCard';
import { pisahProject } from '@/lib/dedupe';

interface HomeTabsProps {
  data: HomeResponse;
}

type CategoryTab = 'manhwa' | 'manhua' | 'manga';

export function HomeTabs({ data }: HomeTabsProps) {
  const [activeTab, setActiveTab] = useState<CategoryTab>('manhwa');

  const categoryItems = data.populer[activeTab] || [];

  const { project, update } = useMemo(
    () => pisahProject(data.projectUpdate || [], data.update || []),
    [data.update, data.projectUpdate]
  );

  return (
    <div className="space-y-8">
      {/* Section Kategori: Manhwa / Manhua / Manga */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(['manhwa', 'manhua', 'manga'] as CategoryTab[]).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`inline-flex shrink-0 items-center rounded-xl border px-4 py-2 text-xs font-semibold capitalize transition ${
                  active
                    ? 'border-primary bg-primary text-white shadow-[0_0_12px_rgb(var(--primary)/0.4)]'
                    : 'border-border bg-surface text-muted hover:text-text'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {categoryItems.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {categoryItems.slice(0, 10).map((comic) => (
              <ComicCard
                key={`${comic.source}-${comic.slug}`}
                comic={comic}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
            Belum ada data untuk kategori {activeTab}.
          </div>
        )}
      </section>

      {/* Section Project, terpisah dari Update Terbaru */}
      {project.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-text">Project Update</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {project.map((comic) => (
              <ComicCard
                key={`${comic.source}-${comic.slug}`}
                comic={comic}
                badgeText="PROJECT"
              />
            ))}
          </div>
          <div className="flex justify-center pt-2">
            <Link
              href="/project"
              className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-text transition hover:border-primary/60 hover:text-primary-light"
            >
              Muat lainnya
            </Link>
          </div>
        </section>
      )}

      {/* Section Update Terbaru */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-text">Update Terbaru</h2>
        </div>

        {update.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {update.map((comic) => (
              <ComicCard
                key={`${comic.source}-${comic.slug}`}
                comic={comic}
                badgeText="BARU"
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">
            Belum ada update terbaru saat ini.
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Link
            href="/komik"
            className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-text transition hover:border-primary/60 hover:text-primary-light"
          >
            Muat lainnya
          </Link>
        </div>
      </section>
    </div>
  );
}