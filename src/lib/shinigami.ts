/**
 * Sumber : https://s1.shinigami.mx (API publik https://api.shinigami.io/v1)
 * Diport dari modul shinigami milik pemilik proyek.
 * Judul dewasa ditandai di daftar (kartu diblur), ditolak di detail dan reader.
 */
import {
  DEWASA,
  type ChapterData,
  type ChapterNav,
  type ChapterSummary,
  type ComicCardItem,
  type ComicDetail,
  type GenreItem,
} from '@/types/comic';
import { formatRelativeTime } from '@/lib/utils';
import { minta } from '@/lib/proxy';
import { TidakTersedia, diblokir, dibuang } from '@/lib/blacklist';

const SITE = 'https://s1.shinigami.mx';
const API = 'https://api.shinigami.io/v1';
export const SHINIGAMI_REFERER = `${SITE}/`;
const SOURCE = 'shinigami';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Batas pengaman pagination chapter. */
const MAKS_HALAMAN = 20;
/** API memakai offset/limit; page dan page_size diabaikan. */
const jendela = (page: number, limit: number) => ({ offset: (page - 1) * limit, limit });
/** Entri pengumuman situs, bukan komik. */
const DISEMBUNYIKAN = ['shinigami news'];

interface Taxonomy {
  slug: string;
  name: string;
}

interface RawManga {
  manga_id: string;
  title?: string;
  description?: string;
  cover_image_url?: string;
  cover_portrait_url?: string;
  status?: number;
  user_rate?: number | null;
  total_chapters?: number | null;
  latest_chapter_number?: number | null;
  latest_chapter_time?: string | null;
  taxonomy?: Record<string, Taxonomy[] | undefined>;
}

interface RawChapter {
  chapter_id: string;
  chapter_number?: number | null;
  release_date?: string | null;
}

interface Balasan<T> {
  retcode: number;
  message?: string;
  data?: T;
  meta?: { has_next?: boolean; next_cursor?: string | null };
}

async function ambil<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
  revalidate = 300
): Promise<Balasan<T>> {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  const res = await minta(url, { Accept: 'application/json', Origin: SITE, Referer: SHINIGAMI_REFERER }, revalidate);
  if (res.status === 404) throw new Error(`tidak ditemukan [shinigami]: ${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} [shinigami]: ${path}`);
  const json = (await res.json()) as Balasan<T>;
  if (json.retcode !== 0) throw new Error(`respons shinigami berubah: ${json.message || 'retcode bukan 0'}`);
  return json;
}

const taxonomy = (m: RawManga, kunci: string): Taxonomy[] => m.taxonomy?.[kunci] || [];
const status = (n?: number): string => (n === 1 ? 'Ongoing' : n === 2 ? 'Completed' : '');

/** Gambar sampul lewat proxy sendiri supaya Referer-nya sesuai. */
function sampul(m: RawManga): string {
  const u = m.cover_portrait_url || m.cover_image_url || '';
  return /^https?:\/\//i.test(u) ? `/api/image?s=${SOURCE}&u=${encodeURIComponent(u)}` : '';
}

function waktuRelatif(iso?: string | null): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? formatRelativeTime(t) : '';
}

const chapterUrl = (chapterId: string): string => `${SITE}/chapter/${chapterId}`;

function kartu(m: RawManga): ComicCardItem {
  const nomor = m.latest_chapter_number;
  return {
    judul: m.title || '',
    slug: m.manga_id,
    source: SOURCE,
    cover: sampul(m),
    tipe: taxonomy(m, 'Format')[0]?.name || '',
    status: status(m.status),
    rating: m.user_rate != null ? String(m.user_rate) : '',
    sinopsis: String(m.description || '').slice(0, 500),
    chapterTerbaru: nomor != null ? `Chapter ${nomor}` : '',
    jumlahChapter: m.total_chapters ?? undefined,
    update: waktuRelatif(m.latest_chapter_time),
    waktu: m.latest_chapter_time || undefined,
    url: `${SITE}/series/${m.manga_id}`,
    dewasa: dewasa(m),
    tagLengkap: taxonomy(m, 'Genre').length > 0,
  };
}

/** Semua taxonomy dicek, bukan cuma Genre, plus tanda 18+ di judul. */
const dewasa = (m: RawManga): boolean =>
  Object.values(m.taxonomy || {}).some((l) => (l || []).some((t) => DEWASA.test(t.name))) ||
  /(18|21)\+/.test(m.title || '');
const anak = (m: RawManga): boolean =>
  dibuang(m.title, ...Object.values(m.taxonomy || {}).flatMap((l) => (l || []).map((t) => t.name)));
const kartuAman = (data?: RawManga[]): ComicCardItem[] =>
  (data || [])
    .filter((m) => m.manga_id && m.title && !DISEMBUNYIKAN.includes(m.title.toLowerCase()) && !anak(m))
    .map(kartu);

async function katalog(params: Record<string, string | number | undefined>, revalidate = 300) {
  const j = await ambil<RawManga[]>('/manga/list', { sort: 'latest', sort_order: 'desc', ...params }, revalidate);
  return { hasil: kartuAman(j.data), hasMore: Boolean(j.meta?.has_next) };
}

export async function terbaru(limit = 24): Promise<ComicCardItem[]> {
  return (await katalog({ is_update: 'true', ...jendela(1, limit) }, 180)).hasil;
}

/**
 * Komik project (garapan sendiri, bukan mirror). Hasil disaring lagi lewat taxonomy "Type",
 * jadi kalau API mengabaikan parameter `type`, komik mirror tidak ikut lolos.
 */
export async function proyek(page = 1, limit = 30) {
  const j = await ambil<RawManga[]>('/manga/list', { type: 'project', sort: 'latest', sort_order: 'desc', ...jendela(page, limit) }, 180);
  const asli = (j.data || []).filter((m) => taxonomy(m, 'Type').some((t) => /project/i.test(t.slug || t.name)));
  return { hasil: kartuAman(asli), hasMore: Boolean(j.meta?.has_next) };
}

export async function populer(limit = 50): Promise<ComicCardItem[]> {
  const j = await ambil<RawManga[]>('/manga/top', { filter: 'all_time', ...jendela(1, limit) });
  return kartuAman(j.data);
}

export async function search(q: string, limit = 60): Promise<ComicCardItem[]> {
  return (await katalog({ q, ...jendela(1, limit) }, 120)).hasil;
}

export function pustaka(tipe: string, page: number, limit = 30) {
  return katalog({ format: tipe.toLowerCase(), ...jendela(page, limit) });
}

export function genre(slug: string, page: number, limit = 24) {
  return katalog({ genre_include: slug.toLowerCase(), genre_include_mode: 'or', ...jendela(page, limit) });
}

export async function genreList(): Promise<GenreItem[]> {
  const j = await ambil<Taxonomy[]>('/taxonomy/list', { type: 'genre', page: 1, page_size: 100 }, 3600);
  return (j.data || [])
    .filter((g) => g.slug && g.name && !DEWASA.test(g.name))
    .map((g) => ({ slug: g.slug, nama: g.name, source: SOURCE, url: `${SITE}/` }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

async function semuaChapter(mangaId: string): Promise<ChapterSummary[]> {
  const hasil: ChapterSummary[] = [];
  const sudah = new Set<string>();
  let cursor: string | undefined;
  for (let i = 0; i < MAKS_HALAMAN; i++) {
    const j = await ambil<RawChapter[]>(`/chapter/${mangaId}/list`, {
      limit: 2000,
      cursor,
      sort_by: 'chapter_number',
      sort_order: 'desc',
    });
    const sebelum = sudah.size;
    for (const ch of j.data || []) {
      if (!UUID.test(ch.chapter_id) || sudah.has(ch.chapter_id)) continue;
      sudah.add(ch.chapter_id);
      const nomor = ch.chapter_number != null ? String(ch.chapter_number) : '';
      hasil.push({
        judul: nomor ? `Chapter ${nomor}` : 'Chapter',
        chapter: nomor,
        slug: ch.chapter_id,
        update: waktuRelatif(ch.release_date),
        url: chapterUrl(ch.chapter_id),
      });
    }
    cursor = j.meta?.next_cursor || undefined;
    // berhenti juga kalau tidak ada chapter baru, supaya tidak meminta halaman yang sama berulang kali
    if (!j.meta?.has_next || !cursor || sudah.size === sebelum) break;
  }
  return hasil;
}

export async function detail(mangaId: string, admin = false): Promise<ComicDetail> {
  if (!UUID.test(mangaId)) throw new Error(`komik tidak ditemukan: ${mangaId}`);
  const [j, chapters] = await Promise.all([
    ambil<RawManga>(`/manga/detail/${mangaId}`),
    semuaChapter(mangaId),
  ]);
  const m = j.data;
  if (!m) throw new Error(`komik tidak ditemukan: ${mangaId}`);
  if (anak(m) || (!admin && dewasa(m))) throw new TidakTersedia(`komik tidak ditemukan: ${mangaId}`);
  const genres = taxonomy(m, 'Genre').map((g) => ({ slug: g.slug, nama: g.name }));

  return {
    judul: m.title || '',
    slug: mangaId,
    source: SOURCE,
    cover: sampul(m),
    tipe: taxonomy(m, 'Format')[0]?.name || '',
    penulis: taxonomy(m, 'Author').map((a) => a.name).join(', '),
    genreUtama: genres[0]?.nama || '',
    status: status(m.status),
    sinopsis: m.description || '',
    genres,
    totalChapter: chapters.length,
    chapters,
    url: `${SITE}/series/${mangaId}`,
  };
}

interface RawHalaman {
  chapter_id: string;
  manga_id: string;
  chapter_number?: number | null;
  base_url?: string;
  chapter?: { path?: string; data?: string[] };
  prev_chapter_id?: string | null;
  next_chapter_id?: string | null;
}

export async function chapter(chapterId: string, admin = false): Promise<ChapterData> {
  if (!UUID.test(chapterId)) throw new Error(`chapter tidak ditemukan: ${chapterId}`);
  const d = (await ambil<RawHalaman>(`/chapter/detail/${chapterId}`, {}, 600)).data;
  if (!d?.base_url || !d.chapter?.path || !d.chapter.data?.length) {
    throw new Error('gambar chapter tidak ditemukan');
  }
  // Link chapter langsung juga tidak boleh meloloskan judul dewasa.
  const manga = (await ambil<RawManga>(`/manga/detail/${d.manga_id}`)).data;
  if (!manga) throw new Error(`chapter tidak ditemukan: ${chapterId}`);
  if (anak(manga) || (!admin && (dewasa(manga) || diblokir(SOURCE, d.manga_id, manga.title)))) {
    throw new TidakTersedia(`chapter tidak ditemukan: ${chapterId}`);
  }

  const { path } = d.chapter;
  const gambar = d.chapter.data.map(
    (file) => `/api/image?s=${SOURCE}&u=${encodeURIComponent(`${d.base_url}${path}${file}`)}`
  );
  const nav = (id?: string | null): ChapterNav | null => (id ? { slug: id, url: chapterUrl(id) } : null);

  return {
    judul: d.chapter_number != null ? `Chapter ${d.chapter_number}` : 'Chapter',
    slug: chapterId,
    source: SOURCE,
    komik: d.manga_id,
    totalGambar: gambar.length,
    gambar,
    prev: nav(d.prev_chapter_id),
    next: nav(d.next_chapter_id),
    url: chapterUrl(chapterId),
  };
}
