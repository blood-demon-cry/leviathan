/**
 * Sumber : https://new.hatsu.to (API publik). Diport dari modul hatsu milik pemilik proyek.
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

const BASE = 'https://new.hatsu.to';
export const HATSU_REFERER = `${BASE}/`;
const SOURCE = 'hatsu';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

interface Orang {
  name: string;
  slug: string;
}

interface RawChapter {
  number?: number | string | null;
  createdAt?: string | null;
}

interface RawMeta {
  genre?: Orang[];
  author?: Orang[];
  score?: number | null;
}

interface RawManga {
  slug?: string;
  title?: string;
  description?: string;
  featuredImage?: string | null;
  type?: string | null;
  status?: string | null;
  isAdult?: boolean | null;
  metadata?: RawMeta;
  genre?: Orang[];
  manga?: RawManga;
  chapter?: RawChapter[];
  chaptersCount?: number | null;
}

async function api<T>(path: string, query: Record<string, string | number | undefined> = {}, revalidate = 300): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  const res = await minta(url, { 'User-Agent': UA, Accept: 'application/json' }, revalidate);
  let body: { success?: boolean; code?: number; message?: string; data?: T } | null = null;
  try {
    body = await res.json();
  } catch {
    throw new Error(`respons hatsu bukan JSON (HTTP ${res.status})`);
  }
  if (!body || body.success !== true) {
    if (res.status === 404 || body?.code === 404) throw new Error(`tidak ditemukan [hatsu]: ${path}`);
    throw new Error(body?.message || `permintaan hatsu gagal (HTTP ${res.status})`);
  }
  return body.data as T;
}

function gambar(src?: string | null): string {
  if (!src) return '';
  try {
    return `/api/image?s=${SOURCE}&u=${encodeURIComponent(new URL(src, BASE).href)}`;
  } catch {
    return '';
  }
}

const rapi = (s?: string | null): string => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '');
const nomorChapter = (c?: RawChapter | null): string => (c?.number != null ? String(c.number) : '');

function waktuRelatif(iso?: string | null): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? formatRelativeTime(t) : '';
}

const teks = (html?: string): string =>
  String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const genreDari = (m: RawManga): Orang[] => m.metadata?.genre || m.genre || [];
const dewasa = (m: RawManga): boolean =>
  Boolean(m.isAdult) || genreDari(m).some((g) => DEWASA.test(g.name)) || /(18|21)\+/.test(m.title || '');

function kartu(list?: RawManga[]): ComicCardItem[] {
  return (list || []).flatMap((item) => {
    const m = item.manga || item;
    const lengkap = { ...m, metadata: m.metadata || item.metadata };
    if (!m.slug || !m.title || dibuang(m.title, ...genreDari(lengkap).map((g) => g.name))) return [];
    const terbaru = m.chapter?.[0];
    const nomor = nomorChapter(terbaru);
    return [{
      judul: m.title,
      slug: m.slug,
      source: SOURCE,
      cover: gambar(m.featuredImage),
      tipe: rapi(m.type),
      status: rapi(m.status),
      rating: lengkap.metadata?.score != null ? String(lengkap.metadata.score) : '',
      chapterTerbaru: nomor ? `Chapter ${nomor}` : '',
      jumlahChapter: m.chaptersCount ?? undefined,
      update: waktuRelatif(terbaru?.createdAt),
      waktu: terbaru?.createdAt || undefined,
      url: `${BASE}/manga/${m.slug}`,
      dewasa: dewasa(lengkap) || Boolean(item.isAdult),
    }];
  });
}

export const terbaru = async () => kartu(await api<RawManga[]>('/api/public/manga/updated', {}, 180));
export const unggulan = async () => kartu(await api<RawManga[]>('/api/public/manga/featured'));
export const proyek = async (limit = 12, page = 1) =>
  kartu(
    (await api<{ project?: RawManga[] }>('/api/public/manga/project', { layout: 'vertical', limit, page: page > 1 ? page : undefined }))
      .project
  );

export async function search(query: string): Promise<ComicCardItem[]> {
  const q = query.trim();
  if (q.length < 3) return []; // batas minimum dari sumbernya
  return kartu(await api<RawManga[]>('/api/public/manga/search', { q, page: 1 }, 120));
}

/** Chapter paling baru di atas. Judul tanpa waktu rilis ditaruh di bawah. */
const urutTerbaru = (list: ComicCardItem[]): ComicCardItem[] =>
  [...list].sort((a, b) => (Date.parse(b.waktu || '') || 0) - (Date.parse(a.waktu || '') || 0));

export async function pustaka(tipe: string, page: number) {
  // Library Hatsu tidak berurutan menurut rilis, jadi halaman pertama ditambah daftar update terbaru.
  const [data, baru] = await Promise.all([
    api<{ total?: number; mangas?: RawManga[] }>('/api/public/library/search', { page, type: tipe.toUpperCase() }),
    page === 1 ? terbaru().catch(() => []) : Promise.resolve([]),
  ]);
  const mentah = data.mangas?.length || 0;
  const cocok = baru.filter((x) => !tipe || x.tipe.toLowerCase() === tipe.toLowerCase());
  const unik = new Map([...kartu(data.mangas), ...cocok].map((x) => [x.slug, x]));
  return { hasil: urutTerbaru([...unik.values()]), hasMore: mentah > 0 && page * mentah < (data.total || 0) };
}

export async function genre(slug: string, page: number, limit = 24) {
  const data = await api<{ totalPages?: number; items?: RawManga[] }>('/api/public/group/genre', {
    slug: slug.toLowerCase(),
    page,
    limit,
    sort: 'popular',
  });
  return { hasil: urutTerbaru(kartu(data.items)), hasMore: page < (data.totalPages || 0) };
}

export async function genreList(): Promise<GenreItem[]> {
  const data = await api<{ allGenres?: Orang[] }>('/api/user/genres', {}, 3600);
  return (data.allGenres || [])
    .filter((g) => !DEWASA.test(g.name))
    .map((g) => ({ slug: g.slug, nama: g.name, source: SOURCE, url: `${BASE}/genre/${g.slug}` }));
}

export async function detail(slug: string, admin = false): Promise<ComicDetail> {
  const path = `/api/public/manga/${encodeURIComponent(slug)}`;
  const m = await api<RawManga>(path);
  if ((!admin && dewasa(m)) || dibuang(m.title, ...genreDari(m).map((g) => g.name))) {
    throw new TidakTersedia(`komik tidak ditemukan: ${slug}`);
  }
  const daftar = await api<{ chapters?: RawChapter[] }>(`${path}/chapter`, { all: 'true' });
  const chapters: ChapterSummary[] = (daftar.chapters || [])
    .filter((c) => nomorChapter(c))
    .sort((a, b) => Number(b.number) - Number(a.number))
    .map((c) => {
      const n = nomorChapter(c);
      return {
        judul: `Chapter ${n}`,
        chapter: n,
        slug: `${slug}/${n}`,
        update: waktuRelatif(c.createdAt),
        url: `${BASE}/manga/${slug}/chapter-${n}`,
      };
    });
  const genres = genreDari(m).map((g) => ({ slug: g.slug, nama: g.name }));

  return {
    judul: m.title || '',
    slug,
    source: SOURCE,
    cover: gambar(m.featuredImage),
    tipe: rapi(m.type),
    penulis: (m.metadata?.author || []).map((a) => a.name).join(', '),
    genreUtama: genres[0]?.nama || '',
    status: rapi(m.status),
    sinopsis: teks(m.description),
    genres,
    totalChapter: chapters.length,
    chapters,
    url: `${BASE}/manga/${slug}`,
  };
}

export async function chapter(slug: string, nomor: string, admin = false): Promise<ChapterData> {
  const data = await api<{
    number?: number | string;
    isAdult?: boolean;
    manga?: { isAdult?: boolean };
    medias?: Array<{ pageNumber?: number; filePath?: string }>;
    prevChapter?: RawChapter | null;
    nextChapter?: RawChapter | null;
  }>(`/api/public/chapter/${encodeURIComponent(nomor)}`, { mangaSlug: slug }, 600);
  if (!admin && (data.isAdult || data.manga?.isAdult || diblokir(SOURCE, slug))) throw new TidakTersedia(`chapter tidak ditemukan: ${slug}/${nomor}`);

  const halaman = (data.medias || [])
    .slice()
    .sort((a, b) => (a.pageNumber || 0) - (b.pageNumber || 0))
    .map((x) => gambar(x.filePath))
    .filter(Boolean);
  if (!halaman.length) throw new Error('gambar chapter tidak ditemukan');

  const nav = (c?: RawChapter | null): ChapterNav | null => {
    const n = nomorChapter(c);
    return n ? { slug: `${slug}/${n}`, url: `${BASE}/manga/${slug}/chapter-${n}` } : null;
  };

  return {
    judul: `Chapter ${data.number ?? nomor}`,
    slug: `${slug}/${nomor}`,
    source: SOURCE,
    komik: slug,
    totalGambar: halaman.length,
    gambar: halaman,
    prev: nav(data.prevChapter),
    next: nav(data.nextChapter),
    url: `${BASE}/manga/${slug}/chapter-${nomor}`,
  };
}
