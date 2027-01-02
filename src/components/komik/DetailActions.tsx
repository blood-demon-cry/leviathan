'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bookmark, ListPlus, Play } from 'lucide-react';
import type { ComicDetail } from '@/types/comic';
import {
  getComicHistory,
  isBookmarked,
  isInQueue,
  toggleBookmark,
  segarkanBookmark,
  toggleQueue,
} from '@/lib/storage';
import { PilihGrup } from '@/components/pustaka/PilihGrup';

interface DetailActionsProps {
  comic: ComicDetail;
}

export function DetailActions({ comic }: DetailActionsProps) {
  const [bookmarked, setBookmarked] = useState(false);
  const [pilihGrup, setPilihGrup] = useState(false);
  const [queued, setQueued] = useState(false);
  const [lastChSlug, setLastChSlug] = useState<string | null>(null);
  const [lastChTitle, setLastChTitle] = useState<string | null>(null);

  useEffect(() => {
    setBookmarked(isBookmarked(comic.source, comic.slug));
    setQueued(isInQueue(comic.source, comic.slug));
    const hist = getComicHistory(comic.source, comic.slug);
    if (hist) {
      setLastChSlug(hist.chapterSlug);
      setLastChTitle(hist.chapterTitle);
    }
  }, [comic.source, comic.slug]);

  const firstChapter =
    comic.chapters.length > 0
      ? comic.chapters[comic.chapters.length - 1]
      : null;

  const targetSlug = lastChSlug || firstChapter?.slug || '';
  const readHref = targetSlug
    ? `/chapter/${encodeURIComponent(comic.source)}/${targetSlug
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`
    : '';

  useEffect(() => {
    segarkanBookmark(comic.source, comic.slug, comic.chapters[0]?.judul);
  }, [comic]);

  const handleBookmark = () => {
    const next = toggleBookmark({
      source: comic.source,
      slug: comic.slug,
      judul: comic.judul,
      cover: comic.cover,
      tipe: comic.tipe,
      chapterTerbaru: comic.chapters[0]?.judul,
    });
    setBookmarked(next);
    setPilihGrup(next);
  };

  const handleQueue = () => {
    const next = toggleQueue({
      source: comic.source,
      slug: comic.slug,
      judul: comic.judul,
      cover: comic.cover,
      tipe: comic.tipe,
    });
    setQueued(next);
  };

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {pilihGrup && <PilihGrup id={`${comic.source}/${comic.slug}`} onTutup={() => setPilihGrup(false)} />}
      {readHref ? (
        <div className="fixed inset-x-3 bottom-[5.5rem] z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-primary/50 bg-surface-elevated p-2.5 pl-4 text-left shadow-lg">
          <div className="min-w-0 flex-1">
            <p className="text-[0.6875rem] text-muted">{lastChTitle ? 'Lanjut membaca' : 'Mulai membaca'}</p>
            <p className="truncate text-sm font-bold text-text">{lastChTitle || firstChapter?.judul}</p>
          </div>
          <Link href={readHref} className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">
            {lastChTitle ? 'Lanjut' : 'Baca'} <Play className="h-3.5 w-3.5 fill-current" />
          </Link>
        </div>
      ) : (
        <button
          type="button"
          disabled
          className="col-span-2 rounded-xl bg-surface-elevated px-4 py-3 text-sm font-semibold text-muted"
        >
          Belum ada chapter
        </button>
      )}

      <button
        type="button"
        onClick={handleBookmark}
        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
          bookmarked
            ? 'border-primary bg-primary/20 text-primary-light'
            : 'border-border bg-surface text-text hover:border-primary/40'
        }`}
      >
        <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-current' : ''}`} />
        {bookmarked ? 'Tersimpan' : 'Bookmark'}
      </button>

      <button
        type="button"
        onClick={handleQueue}
        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
          queued
            ? 'border-primary bg-primary/20 text-primary-light'
            : 'border-border bg-surface text-text hover:border-primary/40'
        }`}
      >
        <ListPlus className="h-4 w-4" />
        {queued ? 'Di Antrean' : 'Antrean'}
      </button>
    </div>
  );
}