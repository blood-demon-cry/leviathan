import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getBookmarks,
  getHistory,
  getQueue,
  getReaderSettings,
  getAllReadChapters,
  replaceLibrary,
  getGroups,
  type BookmarkGroup,
  type BookmarkItem,
  type HistoryItem,
  type QueueItem,
  type ReaderSettings,
} from './storage';

export interface LibrarySnapshot {
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  queue: QueueItem[];
  read: Record<string, string[]>;
  readerSettings: Partial<ReaderSettings>;
  /** Tidak ada di backup lama. */
  groups?: BookmarkGroup[];
}

export interface CloudBackup {
  data: LibrarySnapshot;
  updatedAt: string;
}

const localSnapshot = (): LibrarySnapshot => ({
  bookmarks: getBookmarks(),
  history: getHistory(),
  queue: getQueue(),
  read: getAllReadChapters(),
  readerSettings: getReaderSettings(),
  groups: getGroups(),
});

export async function fetchBackup(db: SupabaseClient, userId: string): Promise<CloudBackup | null> {
  const { data, error } = await db
    .from('user_library')
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data ? { data: data.data as LibrarySnapshot, updatedAt: data.updated_at } : null;
}

export async function saveBackup(db: SupabaseClient, userId: string): Promise<void> {
  const { error } = await db
    .from('user_library')
    .upsert({ user_id: userId, data: localSnapshot(), updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Gabung per komik, yang paling baru menang. Data di HP tidak ikut terhapus. */
function merge<T extends { source: string; slug: string }>(
  local: T[],
  cloud: T[] | undefined,
  time: (x: T) => number,
): T[] {
  const map = new Map<string, T>();
  for (const item of [...local, ...(Array.isArray(cloud) ? cloud : [])]) {
    const key = `${item.source}|${item.slug}`;
    const prev = map.get(key);
    if (!prev || time(item) > time(prev)) map.set(key, item);
  }
  return [...map.values()].sort((a, b) => time(b) - time(a));
}

export function restoreBackup({ data }: CloudBackup): void {
  const local = localSnapshot();
  const read = { ...local.read };
  for (const [key, chapters] of Object.entries(data.read ?? {})) {
    read[key] = [...new Set([...(read[key] ?? []), ...chapters])];
  }
  const groups = new Map((local.groups ?? []).map((g) => [g.nama, g.isi]));
  for (const g of data.groups ?? []) groups.set(g.nama, [...new Set([...(groups.get(g.nama) ?? []), ...g.isi])]);
  replaceLibrary({
    groups: [...groups].map(([nama, isi]) => ({ nama, isi })),
    bookmarks: merge(local.bookmarks, data.bookmarks, (x) => x.addedAt),
    history: merge(local.history, data.history, (x) => x.readAt).slice(0, 100),
    queue: merge(local.queue, data.queue, (x) => x.addedAt).slice(0, 30),
    read,
    readerSettings: { ...local.readerSettings, ...data.readerSettings },
  });
}

/** Tarik backup akun, gabung dengan data HP, lalu simpan lagi. Setelan baca HP tidak ditimpa. */
export async function sinkronKoleksi(db: SupabaseClient, userId: string): Promise<void> {
  const cloud = await fetchBackup(db, userId);
  if (cloud) restoreBackup({ ...cloud, data: { ...cloud.data, readerSettings: {} } });
  await saveBackup(db, userId);
}
