export interface BookmarkItem {
  source: string;
  slug: string;
  judul: string;
  cover: string;
  tipe?: string;
  chapterTerbaru?: string;
  addedAt: number;
  /** Diisi saat chapter terbaru berubah (lihat segarkanBookmark). */
  updatedAt?: number;
}

export interface BookmarkGroup {
  nama: string;
  /** `source/slug` */
  isi: string[];
}

export interface HistoryItem {
  source: string;
  slug: string;
  judul: string;
  cover: string;
  chapterSlug: string;
  chapterTitle: string;
  readAt: number;
}

export interface QueueItem {
  source: string;
  slug: string;
  judul: string;
  cover: string;
  tipe?: string;
  addedAt: number;
}

export type ReaderMode = 'gulir' | 'halaman';
export type AutoScrollSpeed = 'lambat' | 'normal' | 'cepat' | 'kilat';
export type InfinityDelay = number;

export interface ReaderSettings {
  latar: 'tema' | 'hitam' | 'abu' | 'putih';
  celah: boolean;
  lebar: number;
  cerah: number;
  kontras: number;
  progres: boolean;
  autoSembunyi: boolean;
  tombolSamping: boolean;
  tapScroll: boolean;
  jarakTap: number;
  mode: ReaderMode;
  autoScrollSpeed: AutoScrollSpeed;
  infinityChapter: boolean;
  infinityDelay: InfinityDelay;
  lightMode: boolean;
  pinchZoom: boolean;
  arah: 'ltr' | 'rtl';
  lebarPc: number;
  tombolAtas: boolean;
  tombolBeranda: boolean;
  tombolChat: boolean;
  tombolBawah: boolean;
  animasiTap: boolean;
  zonaMenu: boolean;
  tukarSisi: boolean;
  zonaTap: 'samping' | 'vertikal';
  kecepatanTap: number; // durasi animasi (ms)
  preload: boolean;
}

const KEYS = {
  bookmarks: 'leviathan_bookmarks',
  history: 'leviathan_history',
  queue: 'leviathan_queue',
  groups: 'leviathan_groups',
  readerSettings: 'leviathan_reader_settings',
} as const;

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  latar: 'tema',
  celah: false,
  lebar: 100,
  arah: 'ltr',
  lebarPc: 100,
  tombolAtas: true,
  tombolBeranda: true,
  tombolChat: false,
  tombolBawah: true,
  animasiTap: true,
  zonaMenu: true,
  tukarSisi: false,
  zonaTap: 'samping',
  kecepatanTap: 300,
  preload: false,
  cerah: 100,
  kontras: 100,
  progres: false,
  autoSembunyi: false,
  tombolSamping: true,
  tapScroll: false,
  jarakTap: 500,
  mode: 'gulir',
  autoScrollSpeed: 'normal',
  infinityChapter: false,
  infinityDelay: 3,
  lightMode: false,
  pinchZoom: true,
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (key === KEYS.bookmarks) window.dispatchEvent(new Event('lv-bookmark'));
  } catch {
    // ignore quota / private mode errors
  }
}

// Bookmark
export function getBookmarks(): BookmarkItem[] {
  return readJson<BookmarkItem[]>(KEYS.bookmarks, []);
}

export function isBookmarked(source: string, slug: string): boolean {
  return getBookmarks().some((x) => x.source === source && x.slug === slug);
}

export function toggleBookmark(item: Omit<BookmarkItem, 'addedAt'>): boolean {
  const list = getBookmarks();
  const idx = list.findIndex(
    (x) => x.source === item.source && x.slug === item.slug
  );
  if (idx >= 0) {
    list.splice(idx, 1);
    writeJson(KEYS.bookmarks, list);
    const id = `${item.source}/${item.slug}`;
    saveGroups(getGroups().map((g) => ({ ...g, isi: g.isi.filter((x) => x !== id) })));
    return false;
  }
  list.unshift({ ...item, addedAt: Date.now() });
  writeJson(KEYS.bookmarks, list);
  return true;
}

export function segarkanBookmark(source: string, slug: string, chapterTerbaru?: string): void {
  if (!chapterTerbaru) return;
  const list = getBookmarks();
  const item = list.find((x) => x.source === source && x.slug === slug);
  if (!item || item.chapterTerbaru === chapterTerbaru) return;
  item.chapterTerbaru = chapterTerbaru;
  item.updatedAt = Date.now();
  writeJson(KEYS.bookmarks, list);
}

// Grup bookmark
export function getGroups(): BookmarkGroup[] {
  return readJson<BookmarkGroup[]>(KEYS.groups, []);
}

export function saveGroups(next: BookmarkGroup[]): void {
  writeJson(KEYS.groups, next);
}

// Riwayat Baca
export function getHistory(): HistoryItem[] {
  return readJson<HistoryItem[]>(KEYS.history, []);
}

export function getComicHistory(
  source: string,
  slug: string
): HistoryItem | null {
  return (
    getHistory().find((x) => x.source === source && x.slug === slug) || null
  );
}

export function addHistory(item: Omit<HistoryItem, 'readAt'>): void {
  setChaptersRead(item.source, item.slug, [item.chapterSlug], true);
  const list = getHistory().filter(
    (x) => !(x.source === item.source && x.slug === item.slug)
  );
  list.unshift({ ...item, readAt: Date.now() });
  writeJson(KEYS.history, list.slice(0, 100));
}

export function removeHistory(source: string, slug: string): void {
  const list = getHistory().filter(
    (x) => !(x.source === source && x.slug === slug)
  );
  writeJson(KEYS.history, list);
}

export function clearHistory(): void {
  writeJson(KEYS.history, []);
}

// Penanda chapter sudah dibaca
const READ_KEY = 'leviathan_read';

export function getReadChapters(source: string, slug: string): string[] {
  return readJson<Record<string, string[]>>(READ_KEY, {})[`${source}|${slug}`] || [];
}

export function setChaptersRead(source: string, slug: string, chapters: string[], read: boolean): string[] {
  const all = readJson<Record<string, string[]>>(READ_KEY, {});
  const set = new Set(all[`${source}|${slug}`] || []);
  chapters.forEach((c) => (read ? set.add(c) : set.delete(c)));
  all[`${source}|${slug}`] = [...set];
  writeJson(READ_KEY, all);
  return [...set];
}

// Antrean
export function getQueue(): QueueItem[] {
  return readJson<QueueItem[]>(KEYS.queue, []);
}

export function isInQueue(source: string, slug: string): boolean {
  return getQueue().some((x) => x.source === source && x.slug === slug);
}

export function toggleQueue(item: Omit<QueueItem, 'addedAt'>): boolean {
  const list = getQueue();
  const idx = list.findIndex(
    (x) => x.source === item.source && x.slug === item.slug
  );
  if (idx >= 0) {
    list.splice(idx, 1);
    writeJson(KEYS.queue, list);
    return false;
  }
  list.unshift({ ...item, addedAt: Date.now() });
  writeJson(KEYS.queue, list.slice(0, 30));
  return true;
}

// Reader Settings
export function getReaderSettings(): ReaderSettings {
  const saved = readJson<Partial<ReaderSettings>>(KEYS.readerSettings, {});
  return { ...DEFAULT_READER_SETTINGS, ...saved };
}

export function saveReaderSettings(next: ReaderSettings): void {
  writeJson(KEYS.readerSettings, next);
}

// Reset semua data pustaka lokal
export function clearAllLibraryData(): void {
  writeJson(KEYS.bookmarks, []);
  writeJson(KEYS.history, []);
  writeJson(KEYS.queue, []);
  writeJson(KEYS.groups, []);
}

// Dipakai backup akun (src/lib/cloudBackup.ts)
export function getAllReadChapters(): Record<string, string[]> {
  return readJson<Record<string, string[]>>(READ_KEY, {});
}

export function replaceLibrary(next: {
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  queue: QueueItem[];
  read: Record<string, string[]>;
  readerSettings: Partial<ReaderSettings>;
  groups: BookmarkGroup[];
}): void {
  writeJson(KEYS.groups, next.groups);
  writeJson(KEYS.bookmarks, next.bookmarks);
  writeJson(KEYS.history, next.history);
  writeJson(KEYS.queue, next.queue);
  writeJson(READ_KEY, next.read);
  writeJson(KEYS.readerSettings, next.readerSettings);
}
