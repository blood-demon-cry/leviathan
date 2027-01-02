'use client';

import { useState } from 'react';
import { ArrowBigDown, ArrowBigUp, Copy, Eye, Flag, MoreHorizontal, Reply, Trash2 } from 'lucide-react';
import type { CommentItem, Vote } from '@/lib/comments';
import { formatRelativeTime } from '@/lib/utils';
import { Avatar } from './Avatar';
import { CommentBody } from './CommentBody';

interface CommentCardProps {
  comment: CommentItem;
  isOwn: boolean;
  onVote: (comment: CommentItem, value: Vote) => void;
  onReply?: (comment: CommentItem) => void;
  onDelete?: (comment: CommentItem) => void;
  onReport?: (comment: CommentItem) => void;
  footer?: React.ReactNode;
}

const MENU_ITEM = 'flex w-full items-center gap-2 px-3 py-2 text-xs hover:bg-bg';

export function CommentCard({
  comment,
  isOwn,
  onVote,
  onReply,
  onDelete,
  onReport,
  footer,
}: CommentCardProps) {
  const [revealed, setRevealed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const hidden = comment.isSpoiler && !revealed;

  const runFromMenu = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <article className="flex gap-2.5">
      <Avatar name={comment.displayName} url={comment.avatarUrl} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="relative flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-text">{comment.displayName}</span>
          <span className="shrink-0 text-[0.6875rem] text-muted">
            {formatRelativeTime(comment.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu komentar"
            aria-expanded={menuOpen}
            className="ml-auto p-1 text-muted hover:text-text"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-7 z-10 w-40 overflow-hidden rounded-xl border border-border bg-surface-elevated text-text shadow-xl">
              <button
                type="button"
                className={MENU_ITEM}
                onClick={() =>
                  runFromMenu(() => void navigator.clipboard?.writeText(comment.body))
                }
              >
                <Copy className="h-3.5 w-3.5" /> Salin teks
              </button>
              {isOwn && onDelete && (
                <button
                  type="button"
                  className={`${MENU_ITEM} text-rose-300`}
                  onClick={() => runFromMenu(() => onDelete(comment))}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Hapus
                </button>
              )}
              {!isOwn && onReport && (
                <button
                  type="button"
                  className={MENU_ITEM}
                  onClick={() => runFromMenu(() => onReport(comment))}
                >
                  <Flag className="h-3.5 w-3.5" /> Laporkan
                </button>
              )}
            </div>
          )}
        </div>

        {hidden ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-300"
          >
            <Eye className="h-3.5 w-3.5" /> Lihat spoiler
          </button>
        ) : (
          <>
            {comment.body && <CommentBody text={comment.body} />}
            {comment.imageUrl && (
              <img
                src={comment.imageUrl}
                alt="Lampiran komentar"
                loading="lazy"
                className="max-h-60 max-w-full rounded-xl border border-border"
              />
            )}
          </>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {onReply && (
            <button
              type="button"
              onClick={() => onReply(comment)}
              className="inline-flex items-center gap-1 rounded-full bg-surface-elevated px-3 py-1 text-xs font-medium text-text"
            >
              <Reply className="h-3 w-3 text-primary-light" /> Balas
            </button>
          )}
          {footer}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => onVote(comment, 1)}
              aria-label="Upvote"
              className={`p-1 ${comment.myVote === 1 ? 'text-primary-light' : 'text-muted'}`}
            >
              <ArrowBigUp className="h-4 w-4" />
            </button>
            <span className="min-w-[1.25rem] text-center text-xs text-muted">{comment.score}</span>
            <button
              type="button"
              onClick={() => onVote(comment, -1)}
              aria-label="Downvote"
              className={`p-1 ${comment.myVote === -1 ? 'text-rose-300' : 'text-muted'}`}
            >
              <ArrowBigDown className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
