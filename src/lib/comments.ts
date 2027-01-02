import type { SupabaseClient } from '@supabase/supabase-js';

export type Vote = -1 | 0 | 1;

export interface CommentItem {
  id: string;
  source: string;
  comicSlug: string;
  chapterSlug: string;
  userId: string;
  parentId: string | null;
  body: string;
  imageUrl: string | null;
  isSpoiler: boolean;
  createdAt: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  score: number;
  myVote: Vote;
}

export interface ChapterTarget {
  source: string;
  comicSlug: string;
  chapterSlug: string;
}

export const MAX_COMMENT_LENGTH = 1500;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const BUCKET = 'comment-images';
const STORAGE_PREFIX = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;

/** Tanpa target = feed komunitas (komentar utama terbaru). */
export async function fetchComments(
  supabase: SupabaseClient,
  userId: string | null,
  target?: ChapterTarget
): Promise<CommentItem[]> {
  let query = supabase
    .from('chapter_comments')
    .select('*, profiles!chapter_comments_user_id_fkey ( username, display_name, avatar_url )')
    .order('created_at', { ascending: false });

  query = target
    ? query
        .eq('source', target.source)
        .eq('comic_slug', target.comicSlug)
        .eq('chapter_slug', target.chapterSlug)
        .limit(300)
    : query.is('parent_id', null).limit(40);

  const { data: rows, error } = await query;
  if (error) throw error;

  const votes = new Map<string, { score: number; myVote: Vote }>();
  const ids = (rows ?? []).map((r) => r.id);
  if (ids.length) {
    const { data, error: voteError } = await supabase
      .from('comment_votes')
      .select('comment_id, user_id, value')
      .in('comment_id', ids);
    if (voteError) throw voteError;
    for (const v of data ?? []) {
      const entry = votes.get(v.comment_id) ?? { score: 0, myVote: 0 as Vote };
      entry.score += v.value;
      if (v.user_id === userId) entry.myVote = v.value as Vote;
      votes.set(v.comment_id, entry);
    }
  }

  return (rows ?? []).map((r) => {
    const profile = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    const username: string = profile?.username ?? 'pembaca';
    return {
      id: r.id,
      source: r.source,
      comicSlug: r.comic_slug,
      chapterSlug: r.chapter_slug,
      userId: r.user_id,
      parentId: r.parent_id,
      body: r.body,
      // Hanya tampilkan gambar dari storage sendiri, bukan URL sembarangan
      imageUrl: r.image_url?.startsWith(STORAGE_PREFIX) ? r.image_url : null,
      isSpoiler: r.is_spoiler,
      createdAt: new Date(r.created_at).getTime(),
      username,
      displayName: profile?.display_name || username,
      avatarUrl: profile?.avatar_url ?? null,
      score: votes.get(r.id)?.score ?? 0,
      myVote: votes.get(r.id)?.myVote ?? 0,
    };
  });
}

export function applyVote(list: CommentItem[], id: string, next: Vote): CommentItem[] {
  return list.map((c) =>
    c.id === id ? { ...c, myVote: next, score: c.score + next - c.myVote } : c
  );
}

export async function saveVote(
  supabase: SupabaseClient,
  commentId: string,
  userId: string,
  value: Vote
): Promise<void> {
  const { error } =
    value === 0
      ? await supabase.from('comment_votes').delete().eq('comment_id', commentId).eq('user_id', userId)
      : await supabase.from('comment_votes').upsert({ comment_id: commentId, user_id: userId, value });
  if (error) throw error;
}

export async function uploadCommentImage(
  supabase: SupabaseClient,
  userId: string,
  file: File
): Promise<string> {
  const ext = file.type.split('/')[1];
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeCommentImage(supabase: SupabaseClient, url: string): Promise<void> {
  if (url.startsWith(STORAGE_PREFIX)) {
    await supabase.storage.from(BUCKET).remove([url.slice(STORAGE_PREFIX.length)]);
  }
}
