'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from './supabase';
import type { ChapterTarget } from './comments';

export const REACTIONS = [
  { key: 'upvote', emoji: '⬆️', label: 'Upvote' },
  { key: 'bini', emoji: '😍', label: 'My Bini' },
  { key: 'ngakak', emoji: '😂', label: 'Ngakak' },
  { key: 'marah', emoji: '😡', label: 'Marah' },
  { key: 'peak', emoji: '😎', label: 'Peak' },
  { key: 'sedih', emoji: '😭', label: 'Sedih' },
] as const;

export function useReactions(
  { source, comicSlug, chapterSlug }: ChapterTarget,
  userId: string | null,
  onRequireAuth: () => void
) {
  const [rows, setRows] = useState<{ user_id: string; reaction: string }[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { data } = await supabase
      .from('chapter_reactions')
      .select('user_id, reaction')
      .eq('source', source)
      .eq('comic_slug', comicSlug)
      .eq('chapter_slug', chapterSlug);
    if (data) setRows(data);
  }, [source, comicSlug, chapterSlug]);

  useEffect(() => {
    load();
  }, [load]);

  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.reaction] = (counts[r.reaction] ?? 0) + 1;
  const mine = rows.find((r) => r.user_id === userId)?.reaction ?? null;

  const react = async (key: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || busy) return;
    if (!userId) return onRequireAuth();

    const removing = mine === key;
    const match = { source, comic_slug: comicSlug, chapter_slug: chapterSlug, user_id: userId };
    setBusy(true);
    setRows((prev) => {
      const others = prev.filter((r) => r.user_id !== userId);
      return removing ? others : [...others, { user_id: userId, reaction: key }];
    });
    const { error } = removing
      ? await supabase.from('chapter_reactions').delete().match(match)
      : await supabase.from('chapter_reactions').upsert({ ...match, reaction: key });
    if (error) await load();
    setBusy(false);
  };

  return { counts, mine, total: rows.length, react };
}

export type ReactionState = ReturnType<typeof useReactions>;
