'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ChapterSummary } from '@/types/comic';
import { getReadChapters } from '@/lib/storage';
import { buildChapterHref } from '@/lib/utils';

interface ChapterListDrawerProps {
  open: boolean;
  source: string;
  comicSlug: string;
  currentSlug: string;
  chapters: ChapterSummary[];
  onClose: () => void;
}

export function ChapterListDrawer({
  open,
  source,
  comicSlug,
  currentSlug,
  chapters,
  onClose,
}: ChapterListDrawerProps) {
  const [query, setQuery] = useState('');

  const [read, setRead] = useState<string[]>([]);
  useEffect(() => {
    if (open) setRead(getReadChapters(source, comicSlug));
  }, [open, source, comicSlug]);

  if (!open) return null;

  const filtered = chapters.filter((ch) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      ch.judul.toLowerCase().includes(q) || ch.chapter.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[82vh] w-full max-w-lg overflow-hidden rounded-t-3xl border-t border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-text">
              Daftar Chapter ({chapters.length})
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup daftar chapter"
              className="rounded-lg p-1 text-muted hover:bg-bg hover:text-text"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari chapter..."
            className="w-full rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
          />

          <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-1">
            {filtered.map((ch) => {
              const active = ch.slug === currentSlug;
              return (
                <Link
                  key={ch.slug}
                  href={buildChapterHref(source, ch.slug)}
                  replace
                  onClick={onClose}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition ${
                    active
                      ? 'border-primary/60 bg-primary/15 font-semibold text-primary-light'
                      : 'border-border bg-bg text-text hover:border-primary/40'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{ch.judul}</span>
                    <span className="block text-xs font-normal text-muted">
                      {[ch.update, !active && (read.includes(ch.slug) ? 'sudah dibaca' : 'belum dibaca')].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {active && (
                    <span className="shrink-0 text-[0.625rem] font-bold uppercase">
                      Dibaca
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}