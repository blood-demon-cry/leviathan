/**
 * Sumber : https://komikcast.dev (Inertia: data JSON di atribut data-page, tanpa login).
 * Diport dari modul komikcast milik pemilik proyek. Hanya bagian komik; anime dan novel tidak dipakai.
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
import { minta } from '@/lib/proxy';
import { formatRelativeTime } from '@/lib/utils';
import { TidakTersedia, dibuang } from '@/lib/blacklist';

const BASE = 'https://komikcast.dev';
export const KOMIKCAST_REFERER = `${BASE}/`;
const SOURCE = 'komikcast';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const SLUG = /^[a-z0-9-]+$/i;
const NOMOR = /^\d+(\.\d+)?$/;
const MATURE = /^mature$/i;
const terlarang = (nama: string): boolean => DEWASA.test(nama) || MATURE.test(nama);

interface RawGenre {
  name?: string;
  slug?: string;
}

interface RawChapter {
  chapter_number?: string | number | null;
  created_at?: string | null;
}

interface RawImage {
  order?: number;
  r2_url?: string | null;
  image_path?: string | null;
}

interface RawManga {
  title?: string;
  slug?: string;
  poster?: string | null;
  type?: string | null;
  status?: string | null;
  rating?: string | number | null;
  synopsis?: string | null;
  author?: string | null;
  genres?: RawGenre[];
  chapters?: RawChapter[];
  /** Daftar komik hanya memuat chapter terakhir. */
  last_chapter?: RawChapter | null;
}

interface RawProps {
  mangas?: { data?: RawManga[]; next_page_url?: string | null };
  genres?: RawGenre[];
  manga?: RawManga;
  chapter?: RawChapter & { images?: RawImage[] };
  prev?: RawChapter | null;
  next?: RawChapter | null;
}

const ENTITAS: Record<string, string> = { quot: '"', apos: "'", lt: '<', gt: '>', amp: '&' };

/** Satu kali jalan, jadi "&amp;quot;" tidak ikut terurai dua kali. */
const urai = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|quot|apos|lt|gt|amp);/gi, (utuh, e: string) => {
    if (e[0] !== '#') return ENTITAS[e.toLowerCase()] ?? utuh;
    const kode = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return kode <= 0x10ffff ? String.fromCodePoint(kode) : utuh;
  });

async function inertia(path: string, query: Record<string, string> = {}, revalidate = 300): Promise<RawProps> {
  const url = new URL(path, BASE);
  url.search = new URLSearchParams(query).toString();
  const res = await minta(url, { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'id,en;q=0.8' }, revalidate);
  if (res.status === 404) throw new Error(`tidak ditemukan [komikcast]: ${path}`);
  if (!res.ok) throw new Error(`Komikcast HTTP ${res.status}: ${path}`);
  const data = (await res.text()).match(/data-page="([^"]+)"/)?.[1];
  if (!data) throw new Error(`balasan Komikcast tidak dikenali: ${path}`);
  return (JSON.parse(urai(data)) as { props?: RawProps }).props || {};
}

function alamat(src?: string | null): string {
  if (!src) return '';
  try {
    return new URL(src, BASE).href;
  } catch {
    return '';
  }
}

const lewatProxy = (url: string): string =>
  url ? `/api/image?s=${SOURCE}&u=${encodeURIComponent(url)}` : '';

const rapi = (s?: string | null): string => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '');
const slugGenre = (g: RawGenre): string => g.slug || (g.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const namaGenre = (list: RawGenre[] = []): string[] => list.map((g) => g.name?.trim() || '').filter(Boolean);

/** "12.00" jadi "12". */
const angka = (n: string | number | null | undefined): string => {
  const s = String(n ?? '').trim();
  return NOMOR.test(s) ? String(Number(s)) : '';
};

/** Bagian slug chapter memakai nomor asli dari situs, supaya alamat readernya cocok. */
const slugChapter = (slug: string, c: RawChapter): string => `${slug}/chapter-${String(c.chapter_number).trim()}`;

function ringkasChapter(slug: string, list: RawChapter[] = []): ChapterSummary[] {
  return list
    .flatMap((c) => {
      const n = angka(c.chapter_number);
      if (!n) return [];
      const t = Date.parse(c.created_at || '');
      return [{
        judul: `Chapter ${n}`,
        chapter: n,
        slug: slugChapter(slug, c),
        update: Number.isFinite(t) ? formatRelativeTime(t) : '',
        url: `${BASE}/manga/${slug}/chapter/${String(c.chapter_number).trim()}`,
      }];
    })
    .sort((a, b) => Number(b.chapter) - Number(a.chapter));
}

function kartu(list: RawManga[] = []): ComicCardItem[] {
  return list.flatMap((m) => {
    const genre = namaGenre(m.genres);
    if (!m.slug || !m.title || /^novel$/i.test(m.type || '') || dibuang(m.title, ...genre)) return [];
    const daftarBab = m.last_chapter ? [m.last_chapter] : m.chapters || [];
    const terbaru = ringkasChapter(m.slug, daftarBab)[0];
    const t = Math.max(-1, ...daftarBab.map((c) => Date.parse(c.created_at || '') || -1));
    return [{
      judul: m.title,
      slug: m.slug,
      source: SOURCE,
      cover: lewatProxy(alamat(m.poster)),
      tipe: rapi(m.type),
      status: rapi(m.status),
      rating: m.rating ? String(m.rating) : '',
      chapterTerbaru: terbaru?.judul || '',
      update: t > 0 ? formatRelativeTime(t) : '',
      waktu: t > 0 ? new Date(t).toISOString() : undefined,
      url: `${BASE}/manga/${m.slug}`,
      dewasa: genre.some(terlarang) || /(18|21)\+/.test(m.title),
    }];
  });
}

interface Filter {
  page?: number;
  sort?: 'latest_update' | 'popular';
  tipe?: string;
  genre?: string;
  search?: string;
}

export async function daftar({ page = 1, sort = 'latest_update', tipe = '', genre = '', search = '' }: Filter = {}) {
  const props = await inertia('/manga', {
    page: String(page),
    sort,
    ...(tipe ? { type: rapi(tipe) } : {}),
    ...(genre ? { genre } : {}),
    ...(search ? { search } : {}),
  });
  if (!Array.isArray(props.mangas?.data)) throw new Error('balasan daftar Komikcast tidak dikenali');
  return { hasil: kartu(props.mangas.data), hasMore: Boolean(props.mangas.next_page_url) };
}

export const terbaru = async () => (await daftar()).hasil;
export const populer = async () => (await daftar({ sort: 'popular' })).hasil;
export const pustaka = (tipe: string, page: number) => daftar({ tipe, page });
export const genre = (slug: string, page: number) => daftar({ genre: slug, page });
export const search = async (query: string) => (await daftar({ search: query })).hasil;

export async function genreList(): Promise<GenreItem[]> {
  const props = await inertia('/manga', {}, 3600);
  return (props.genres || []).flatMap((g) => {
    const nama = g.name?.trim();
    if (!nama || terlarang(nama) || dibuang(nama)) return [];
    const slug = slugGenre(g);
    return [{ nama, slug, source: SOURCE, url: `${BASE}/manga?genre=${slug}` }];
  });
}

export async function detail(slug: string, admin = false): Promise<ComicDetail> {
  if (!SLUG.test(slug)) throw new Error(`komik tidak ditemukan: ${slug}`);
  const m = (await inertia(`/manga/${slug}`)).manga;
  if (!m?.title) throw new Error(`komik tidak ditemukan: ${slug}`);

  const nama = namaGenre(m.genres);
  const bertanda = nama.some(terlarang) || /(18|21)\+/.test(m.title);
  if (dibuang(m.title, ...nama) || (!admin && bertanda)) {
    throw new TidakTersedia(`komik tidak ditemukan: ${slug}`);
  }
  const genres: GenreItem[] = (m.genres || [])
    .filter((g) => g.name)
    .map((g) => ({ nama: g.name as string, slug: slugGenre(g) }));
  const chapters = ringkasChapter(slug, m.chapters);

  return {
    judul: m.title,
    slug,
    source: SOURCE,
    cover: lewatProxy(alamat(m.poster)),
    tipe: rapi(m.type),
    penulis: m.author || '',
    genreUtama: genres[0]?.nama || '',
    status: rapi(m.status),
    sinopsis: m.synopsis?.trim() || '',
    genres,
    totalChapter: chapters.length,
    chapters,
    url: `${BASE}/manga/${slug}`,
  };
}

export async function chapter(slug: string, ch: string, admin = false): Promise<ChapterData> {
  const nomor = ch.replace(/^chapter-/i, '');
  if (!NOMOR.test(nomor)) throw new Error(`chapter tidak ditemukan: ${slug}/${ch}`);
  // Lewat detail supaya filter dewasa juga berlaku di reader.
  await detail(slug, admin);
  const props = await inertia(`/manga/${slug}/chapter/${nomor}`, {}, 600);
  if (!props.chapter) throw new Error(`chapter tidak ditemukan: ${slug}/${ch}`);

  const gambar = [...(props.chapter.images || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((x) => lewatProxy(alamat(x.r2_url || x.image_path)))
    .filter(Boolean);
  if (!gambar.length) throw new Error('gambar chapter tidak ditemukan');

  const nav = (c?: RawChapter | null): ChapterNav | null =>
    c && angka(c.chapter_number)
      ? { slug: slugChapter(slug, c), url: `${BASE}/manga/${slug}/chapter/${String(c.chapter_number).trim()}` }
      : null;

  return {
    judul: `Chapter ${angka(props.chapter.chapter_number) || angka(nomor)}`,
    slug: `${slug}/chapter-${nomor}`,
    source: SOURCE,
    komik: slug,
    totalGambar: gambar.length,
    gambar,
    prev: nav(props.prev),
    next: nav(props.next),
    url: `${BASE}/manga/${slug}/chapter/${nomor}`,
  };
}
