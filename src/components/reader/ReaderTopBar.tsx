'use client';

import { useState } from 'react';
import { ArrowLeft, Bookmark, Flag, MoreVertical, Share2 } from 'lucide-react';
import { TautanDetail } from './TautanDetail';

interface ReaderTopBarProps {
  visible: boolean;
  detailHref: string;
  comicTitle: string;
  chapterTitle: string;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onOpenReport: () => void;
  onOpenShare: () => void;
}

export function ReaderTopBar({
  visible,
  detailHref,
  comicTitle,
  chapterTitle,
  bookmarked,
  onToggleBookmark,
  onOpenReport,
  onOpenShare,
}: ReaderTopBarProps) {
  const [menu, setMenu] = useState(false);
  return (
    <div
      className={`fixed inset-x-0 top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-md transition-transform duration-200 ${
        visible ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-1.5 px-3">
        <TautanDetail
          href={detailHref}
          aria-label="Kembali ke detail komik"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text transition hover:bg-surface"
        >
          <ArrowLeft className="h-5 w-5" />
        </TautanDetail>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-text">
            {comicTitle}
          </p>
          <p className="truncate text-xs text-muted">{chapterTitle}</p>
        </div>

        <button
          type="button"
          onClick={onToggleBookmark}
          aria-label="Bookmark komik"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:bg-surface ${
            bookmarked ? 'text-primary-light' : 'text-muted'
          }`}
        >
          <Bookmark className={`h-5 w-5 ${bookmarked ? 'fill-current' : ''}`} />
        </button>

        <button type="button" aria-label="Menu lainnya" onClick={() => setMenu((v) => !v)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted">
          <MoreVertical className="h-5 w-5" />
        </button>
        {menu && (
          <div className="absolute right-3 top-14 w-48 rounded-xl border border-border bg-surface p-1 text-sm text-text">
            <button type="button" onClick={() => { setMenu(false); onOpenReport(); }} className="flex w-full items-center gap-2 p-2.5">
              <Flag className="h-4 w-4" /> Laporkan chapter
            </button>
            <button type="button" onClick={() => { setMenu(false); onOpenShare(); }} className="flex w-full items-center gap-2 p-2.5">
              <Share2 className="h-4 w-4" /> Bagikan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}