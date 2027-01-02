'use client';

import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  List,
  MessageSquare,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';

interface ReaderBottomBarProps {
  visible: boolean;
  prevHref: string | null;
  nextHref: string | null;
  autoScrolling: boolean;
  commentCount: number;
  onOpenChapters: () => void;
  onToggleAutoScroll: () => void;
  onOpenSettings: () => void;
  onOpenComments: () => void;
}

export function ReaderBottomBar({
  visible,
  prevHref,
  nextHref,
  autoScrolling,
  commentCount,
  onOpenChapters,
  onToggleAutoScroll,
  onOpenSettings,
  onOpenComments,
}: ReaderBottomBarProps) {
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur-md transition-transform duration-200 ${
        visible ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-1.5">
        {prevHref ? (
          <Link
            href={prevHref}
            replace
            className="flex h-11 w-10 items-center justify-center rounded-xl text-text hover:bg-surface"
            aria-label="Chapter sebelumnya"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
        ) : (
          <span className="flex h-11 w-10 items-center justify-center text-muted/40">
            <ChevronLeft className="h-5 w-5" />
          </span>
        )}

        <button
          type="button"
          onClick={onOpenChapters}
          className="flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[0.6875rem] font-medium text-muted hover:text-text"
        >
          <List className="h-4 w-4" />
          Chapter
        </button>

        <button
          type="button"
          onClick={onToggleAutoScroll}
          className={`flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[0.6875rem] font-medium transition ${
            autoScrolling ? 'text-primary-light' : 'text-muted hover:text-text'
          }`}
        >
          {autoScrolling ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          Auto
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[0.6875rem] font-medium text-muted hover:text-text"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Mode
        </button>

        <button
          type="button"
          onClick={onOpenComments}
          className="relative flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[0.6875rem] font-medium text-muted hover:text-text"
        >
          <MessageSquare className="h-4 w-4" />
          <span>Komentar</span>
          {commentCount > 0 && (
            <span className="absolute right-1.5 top-0.5 rounded-full bg-primary px-1 text-[0.5625rem] font-bold leading-tight text-white">
              {commentCount > 99 ? '99+' : commentCount}
            </span>
          )}
        </button>

        {nextHref ? (
          <Link
            href={nextHref}
            replace
            className="flex h-11 w-10 items-center justify-center rounded-xl text-text hover:bg-surface"
            aria-label="Chapter berikutnya"
          >
            <ChevronRight className="h-5 w-5" />
          </Link>
        ) : (
          <span className="flex h-11 w-10 items-center justify-center text-muted/40">
            <ChevronRight className="h-5 w-5" />
          </span>
        )}
      </div>
    </div>
  );
}