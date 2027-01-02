'use client';

import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  applyVote,
  fetchComments,
  removeCommentImage,
  saveVote,
  uploadCommentImage,
  type ChapterTarget,
  type CommentItem,
  type Vote,
} from '@/lib/comments';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import type { ReactionState } from '@/lib/useReactions';
import { CommentCard } from '@/components/comments/CommentCard';
import { CommentComposer, type CommentDraft } from '@/components/comments/CommentComposer';
import { CommentRules } from './CommentRules';
import { ReactionGrid } from './ReactionGrid';

type SortMode = 'baru' | 'teratas' | 'lama';

const SORTERS: Record<SortMode, (a: CommentItem, b: CommentItem) => number> = {
  baru: (a, b) => b.createdAt - a.createdAt,
  teratas: (a, b) => b.score - a.score,
  lama: (a, b) => a.createdAt - b.createdAt,
};

interface CommentDrawerProps extends ChapterTarget {
  open: boolean;
  userId: string | null;
  reactions: ReactionState;
  onClose: () => void;
  onCountChange: (count: number) => void;
  onRequireAuth: () => void;
}

export function CommentDrawer({
  open,
  source,
  comicSlug,
  chapterSlug,
  userId,
  reactions,
  onClose,
  onCountChange,
  onRequireAuth,
}: CommentDrawerProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [sort, setSort] = useState<SortMode>('baru');
  const [loading, setLoading] = useState(false);
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setLoading(true);
    try {
      const list = await fetchComments(supabase, userId, { source, comicSlug, chapterSlug });
      setComments(list);
      onCountChange(list.length);
    } catch (e) {
      setMessage((e as Error).message || 'Gagal memuat komentar.');
    } finally {
      setLoading(false);
    }
  }, [source, comicSlug, chapterSlug, userId, onCountChange]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (!open) return null;

  const users = Array.from(
    new Map(
      comments.map((c) => [c.username, { username: c.username, name: c.displayName, avatarUrl: c.avatarUrl }])
    ).values()
  ).slice(0, 8);

  const handleVote = async (comment: CommentItem, value: Vote) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (!userId) return onRequireAuth();
    const next: Vote = comment.myVote === value ? 0 : value;
    setComments((prev) => applyVote(prev, comment.id, next));
    try {
      await saveVote(supabase, comment.id, userId, next);
    } catch {
      setMessage('Vote gagal disimpan.');
      load();
    }
  };

  const handleSend = async ({ body, isSpoiler, file }: CommentDraft) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return false;
    if (!userId) {
      onRequireAuth();
      return false;
    }
    setMessage('');
    let imageUrl: string | null = null;
    try {
      if (file) imageUrl = await uploadCommentImage(supabase, userId, file);
      const { error } = await supabase.from('chapter_comments').insert({
        source,
        comic_slug: comicSlug,
        chapter_slug: chapterSlug,
        user_id: userId,
        parent_id: replyTo ? (replyTo.parentId ?? replyTo.id) : null,
        body,
        is_spoiler: isSpoiler,
        image_url: imageUrl,
      });
      if (error) throw error;
    } catch (e) {
      if (imageUrl) await removeCommentImage(supabase, imageUrl);
      setMessage((e as Error).message || 'Gagal mengirim komentar.');
      return false;
    }
    setReplyTo(null);
    await load();
    return true;
  };

  const handleDelete = async (comment: CommentItem) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !window.confirm('Hapus komentar ini beserta balasannya?')) return;
    const { error } = await supabase.from('chapter_comments').delete().eq('id', comment.id);
    if (error) return setMessage(error.message);
    if (comment.imageUrl) await removeCommentImage(supabase, comment.imageUrl);
    setReplyTo(null);
    await load();
  };

  const handleReport = async (comment: CommentItem) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (!userId) return onRequireAuth();
    const { error } = await supabase
      .from('comment_reports')
      .insert({ comment_id: comment.id, user_id: userId });
    // 23505 = sudah pernah dilaporkan
    setMessage(error && error.code !== '23505' ? error.message : 'Laporan terkirim.');
  };

  const roots = comments.filter((c) => !c.parentId).sort(SORTERS[sort]);
  const cardProps = {
    onVote: handleVote,
    onReply: setReplyTo,
    onDelete: handleDelete,
    onReport: handleReport,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border-t border-border bg-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <h2 className="mr-auto text-sm font-bold text-text">{comments.length} komentar</h2>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            aria-label="Urutkan komentar"
            className="rounded-lg border border-border bg-bg px-2 py-1 text-xs font-semibold text-text"
          >
            <option value="baru">Paling baru</option>
            <option value="teratas">Teratas</option>
            <option value="lama">Terlama</option>
          </select>
          <button type="button" onClick={onClose} aria-label="Tutup komentar" className="p-1 text-muted">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          <ReactionGrid {...reactions} />
          <CommentRules />

          {!isSupabaseConfigured ? (
            <p className="py-8 text-center text-xs text-muted">
              Komentar aktif setelah environment variable Supabase diisi.
            </p>
          ) : loading && comments.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">Memuat komentar...</p>
          ) : roots.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">
              Belum ada komentar di chapter ini. Jadilah yang pertama!
            </p>
          ) : (
            roots.map((root) => (
              <div key={root.id} className="space-y-3">
                <CommentCard comment={root} isOwn={root.userId === userId} {...cardProps} />
                <div className="ml-4 space-y-3 border-l border-border pl-3 empty:hidden">
                  {comments
                    .filter((c) => c.parentId === root.id)
                    .sort(SORTERS.lama)
                    .map((reply) => (
                      <CommentCard key={reply.id} comment={reply} isOwn={reply.userId === userId} {...cardProps} />
                    ))}
                </div>
              </div>
            ))
          )}
        </div>

        {message && <p className="px-4 py-1 text-xs text-amber-300">{message}</p>}

        <CommentComposer
          replyToName={replyTo?.displayName ?? null}
          users={users}
          onCancelReply={() => setReplyTo(null)}
          onSubmit={handleSend}
          onError={setMessage}
        />
      </div>
    </div>
  );
}
