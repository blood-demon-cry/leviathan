import Link from 'next/link';
import { TautanDetail } from './TautanDetail';
import { BookOpen, List, MessageSquare } from 'lucide-react';
import { getProxiedImageUrl } from '@/lib/image';
import type { ReactionState } from '@/lib/useReactions';
import { ReactionGrid } from './ReactionGrid';

interface EndOfChapterCardProps {
  chapterTitle: string;
  comicCover: string;
  detailHref: string;
  next: { href: string; title: string; update: string } | null;
  countdown: number | null;
  commentCount: number;
  reactions: ReactionState;
  onOpenChapters: () => void;
  onOpenComments: () => void;
}

const ACTION =
  'flex items-center justify-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-2.5 text-xs font-semibold text-text transition hover:border-primary/40';

export function EndOfChapterCard({
  chapterTitle,
  comicCover,
  detailHref,
  next,
  countdown,
  commentCount,
  reactions,
  onOpenChapters,
  onOpenComments,
}: EndOfChapterCardProps) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
      <p className="text-sm font-semibold text-text">Selesai baca {chapterTitle}</p>

      {next ? (
        <div className="space-y-3 rounded-xl border border-primary/30 bg-bg/80 p-3.5">
          <div className="flex gap-3">
            {comicCover && (
              <img
                src={getProxiedImageUrl(comicCover)}
                alt=""
                className="h-24 w-16 shrink-0 rounded-lg object-cover"
              />
            )}
            <div className="self-center">
              <p className="text-xs text-muted">Selanjutnya</p>
              <p className="text-base font-bold text-primary-light">{next.title}</p>
              {next.update && <p className="text-xs text-muted">{next.update}</p>}
              {countdown !== null && (
                <p className="text-xs text-amber-300">Lanjut otomatis dalam {countdown} dtk...</p>
              )}
            </div>
          </div>
          <Link
            href={next.href}
            replace
            className="inline-block rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
          >
            Lanjut ›
          </Link>
        </div>
      ) : (
        <p className="text-xs text-muted">Ini chapter paling baru yang tersedia.</p>
      )}

      <ReactionGrid {...reactions} />

      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={onOpenComments} className={ACTION}>
          <MessageSquare className="h-4 w-4 text-primary-light" />
          Komentar ({commentCount})
        </button>
        <TautanDetail href={detailHref} className={ACTION}>
          <BookOpen className="h-4 w-4 text-primary-light" />
          Lihat Komik
        </TautanDetail>
        <button type="button" onClick={onOpenChapters} className={ACTION}>
          <List className="h-4 w-4 text-primary-light" />
          Chapter
        </button>
      </div>
    </div>
  );
}
