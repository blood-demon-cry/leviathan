/**
 * Sumber : https://siikomik.com (tanpa login). Daftar, detail, dan chapter dari REST API /api/v1,
 * reader dari payload Next.js (self.__next_f). Diport dari modul siikomik milik pemilik proyek.
 * Judul dewasa/mature ditandai di daftar (kartu diblur), ditolak di detail dan reader.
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

const BASE = 'https://siikomik.com';
export const SIIKOMIK_REFERER = `${BASE}/`;
const SOURCE = 'siikomik';
const UA = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const SLUG = /^[a-z0-9-]+$/;
const MATURE = /^mature$/i;
const terlarang = (nama: string): boolean => DEWASA.test(nama) || MATURE.test(nama);

async function ambil(path: string, revalidate = 300): Promise<string> {
  const res = await minta(new URL(path, BASE), { 'User-Agent': UA, Accept: 'text/html' }, revalidate);
  if (res.status === 404) throw new Error(`tidak ditemukan [siikomik]: ${path}`);
  if (!res.ok) throw new Error(`Siikomik HTTP ${res.status}: ${path}`);
  return res.text();
}

/** Alamat penuh dari src, termasuk yang dibungkus /_next/image?url=... */
function alamat(src = ''): string {
  if (!src || src.startsWith('data:')) return '';
  try {
    const u = new URL(src, BASE);
    const dalam = u.pathname === '/_next/image' ? u.searchParams.get('url') : null;
    return dalam ? new URL(dalam, BASE).href : u.href;
  } catch {
    return '';
  }
}

const lewatProxy = (url: string): string =>
  url ? `/api/image?s=${SOURCE}&u=${encodeURIComponent(url)}` : '';

const srcGambar = (img: { attr(nama: string): string | undefined }): string =>
  alamat(img.attr('src')) ||
  alamat(img.attr('data-src')) ||
  alamat((img.attr('srcset') || '').trim().split(/\s+/)[0]);

const judulDariSlug = (slug: string): string =>
  slug.split('-').filter(Boolean).map((k) => k[0].toUpperCase() + k.slice(1)).join(' ');

/** Bentuk balasan /api/v1/comic (hanya field yang dipakai). */
interface RawChapter {
  name?: string;
  number?: number | null;
  publishedAt?: string | null;
  locked?: boolean;
}

interface RawComic {
  slug?: string;
  title?: string;
  type?: string | null;
  status?: string | null;
  isAdult?: boolean;
  cover?: { thumbnail350?: string; thumbnailDefault?: string; url?: string } | null;
  ratingAvg?: number;
  latestChapters?: RawChapter[];
  genres?: string[];
  alternativeTitles?: string[];
}

interface RawList {
  items?: RawComic[];
  nextCursor?: string | null;
}

interface RawDetail extends Omit<RawComic, 'genres'> {
  genres?: Array<string | { name?: string }>;
  synopsis?: string | null;
  author?: string | { name?: string } | null;
}

interface RawDaftarChapter extends RawChapter {
  slug?: string;
}

const PER_HALAMAN = 24;
/** Batas pengaman saat mengikuti cursor. */
const MAKS_HALAMAN = 50;

async function api<T>(path: string, query: Record<string, string> = {}): Promise<T> {
  const url = new URL(`/api/v1${path}`, BASE);
  url.search = new URLSearchParams(query).toString();
  const res = await minta(url, { 'User-Agent': UA, Accept: 'application/json', Referer: SIIKOMIK_REFERER }, 300);
  if (res.status === 404) throw new Error(`tidak ditemukan [siikomik]: ${path}`);
  if (!res.ok) throw new Error(`Siikomik HTTP ${res.status}: ${path}`);
  const body = (await res.json().catch(() => null)) as T | null;
  if (!body) throw new Error(`balasan Siikomik tidak dikenali: ${path}`);
  return body;
}

async function daftar(cursor = '', admin = false, limit = PER_HALAMAN): Promise<RawList> {
  const body = await api<RawList>('/comic', {
    limit: String(limit),
    sort: 'latest',
    ...(cursor ? { cursor } : {}),
    ...(admin ? {} : { hideAdult: '1' }),
  });
  if (!Array.isArray(body.items)) throw new Error('balasan daftar Siikomik tidak dikenali');
  return body;
}

/** Seluruh katalog, mengikuti nextCursor. Untuk pencarian dan filter yang dikerjakan di sisi kita. */
async function katalog(): Promise<RawComic[]> {
  const hasil: RawComic[] = [];
  let cursor = '';
  for (let i = 0; i < MAKS_HALAMAN; i++) {
    const r = await daftar(cursor, false, 50);
    hasil.push(...(r.items || []));
    if (!r.nextCursor || r.nextCursor === cursor || !r.items?.length) break;
    cursor = r.nextCursor;
  }
  return [...new Map(hasil.map((x) => [x.slug, x])).values()];
}

const slugGenre = (nama: string): string => nama.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const rapi = (s?: string | null): string => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : '');

function kartu(list: RawComic[] = []): ComicCardItem[] {
  return list.flatMap((m) => {
    if (!m.slug || !m.title || dibuang(m.title, ...(m.genres || []))) return [];
    // Chapter terkunci (berbayar) tidak bisa dibaca. Kalau semuanya terkunci,
    // dibiarkan kosong supaya diisi chapter gratis dari halaman detail.
    const gratis = m.latestChapters?.find((c) => c.locked === false);
    const t = Date.parse(gratis?.publishedAt || '');
    return [{
      judul: m.title,
      slug: m.slug,
      source: SOURCE,
      cover: lewatProxy(alamat(m.cover?.thumbnail350 || m.cover?.thumbnailDefault || m.cover?.url)),
      tipe: rapi(m.type),
      status: rapi(m.status),
      rating: m.ratingAvg ? String(m.ratingAvg) : '',
      chapterTerbaru: gratis?.number != null ? `Chapter ${gratis.number}` : '',
      update: Number.isFinite(t) ? formatRelativeTime(t) : '',
      waktu: Number.isFinite(t) ? new Date(t).toISOString() : undefined,
      url: `${BASE}/komik/${m.slug}/`,
      dewasa: Boolean(m.isAdult || m.genres?.some(terlarang) || /(18|21)\+/.test(m.title)),
    }];
  });
}

export async function pustaka(tipe: string, page: number, admin = false) {
  if (!tipe) {
    const r = await daftar(page > 1 ? `offset:${(page - 1) * PER_HALAMAN}` : '', admin);
    return { hasil: kartu(r.items), hasMore: Boolean(r.nextCursor) };
  }
  const cocok = kartu((await katalog()).filter((x) => x.type?.toLowerCase() === tipe.toLowerCase()));
  return { hasil: cocok.slice((page - 1) * PER_HALAMAN, page * PER_HALAMAN), hasMore: page * PER_HALAMAN < cocok.length };
}

export const terbaru = async () => kartu((await daftar()).items);

export async function search(query: string): Promise<ComicCardItem[]> {
  const kata = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!kata.length) return [];
  return kartu(
    (await katalog()).filter((x) => {
      const judul = [x.title, ...(x.alternativeTitles || [])].join(' ').toLowerCase();
      return kata.every((k) => judul.includes(k));
    })
  );
}

export async function genre(slug: string, page: number, limit = PER_HALAMAN) {
  const cocok = kartu((await katalog()).filter((x) => x.genres?.some((g) => slugGenre(g) === slug.toLowerCase())));
  return { hasil: cocok.slice((page - 1) * limit, page * limit), hasMore: page * limit < cocok.length };
}

export async function genreList(): Promise<GenreItem[]> {
  const nama = [...new Set((await katalog()).flatMap((x) => x.genres || []))].filter((g) => !terlarang(g)).sort();
  return nama.map((g) => ({ nama: g, slug: slugGenre(g), source: SOURCE, url: `${BASE}/komik/?genre=${slugGenre(g)}` }));
}

const namaDari = (x: string | { name?: string } | null | undefined): string =>
  (typeof x === 'string' ? x : x?.name || '').trim();

async function semuaChapter(slug: string): Promise<RawDaftarChapter[]> {
  const hasil: RawDaftarChapter[] = [];
  let cursor = '';
  for (let i = 0; i < MAKS_HALAMAN; i++) {
    const r = await api<{ items?: RawDaftarChapter[]; nextCursor?: string | null }>(
      `/comic/${slug}/chapters`,
      cursor ? { cursor } : {}
    );
    if (!Array.isArray(r.items)) throw new Error('balasan chapter Siikomik tidak dikenali');
    hasil.push(...r.items);
    if (!r.nextCursor || r.nextCursor === cursor || !r.items.length) break;
    cursor = r.nextCursor;
  }
  return hasil;
}

export async function detail(slug: string, admin = false): Promise<ComicDetail> {
  if (!SLUG.test(slug)) throw new Error(`komik tidak ditemukan: ${slug}`);
  const [d, daftarChapter] = await Promise.all([api<RawDetail>(`/comic/${slug}`), semuaChapter(slug)]);
  if (!d.title) throw new Error(`balasan detail Siikomik tidak dikenali: ${slug}`);
  const judul = d.title.trim();

  const namaGenre = [...new Set((d.genres || []).map(namaDari).filter(Boolean))];
  const bertanda = Boolean(d.isAdult) || namaGenre.some(terlarang) || /(18|21)\+/.test(judul);
  if (dibuang(judul, ...namaGenre) || (!admin && bertanda)) {
    throw new TidakTersedia(`komik tidak ditemukan: ${slug}`);
  }
  const genres: GenreItem[] = namaGenre.map((nama) => ({ nama, slug: slugGenre(nama) }));

  // Chapter bergembok tidak dimunculkan (reader ikut menolak). Muncul sendiri begitu gemboknya dibuka.
  const chapters: ChapterSummary[] = daftarChapter
    .flatMap((c) => {
      if (c.locked === true || !c.slug || !/^chapter-[a-z0-9.-]+$/i.test(c.slug)) return [];
      const n = c.number != null ? String(c.number) : c.slug.replace(/^chapter-/i, '');
      const t = Date.parse(c.publishedAt || '');
      return [{
        judul: `Chapter ${n}`,
        chapter: n,
        slug: `${slug}/${c.slug}`,
        update: Number.isFinite(t) ? formatRelativeTime(t) : '',
        url: `${BASE}/komik/${slug}/${c.slug}/`,
      }];
    })
    .sort((a, b) => parseFloat(b.chapter) - parseFloat(a.chapter));

  return {
    judul,
    slug,
    source: SOURCE,
    cover: lewatProxy(alamat(d.cover?.url || d.cover?.thumbnail350 || d.cover?.thumbnailDefault)),
    tipe: rapi(d.type),
    penulis: namaDari(d.author),
    genreUtama: genres[0]?.nama || '',
    status: rapi(d.status),
    sinopsis: d.synopsis?.trim() || '',
    genres,
    totalChapter: chapters.length,
    chapters,
    url: `${BASE}/komik/${slug}/`,
  };
}

interface RawReader {
  initialPages?: { pages?: Array<{ position?: number; url?: string }> | null } | null;
  meta?: { chapter?: { locked?: boolean } };
}

/** Objek pertama di pohon payload yang punya `initialPages`. */
function cariReader(x: unknown): RawReader | null {
  if (!x || typeof x !== 'object') return null;
  if ('initialPages' in x) return x as RawReader;
  for (const anak of Object.values(x)) {
    const hasil = cariReader(anak);
    if (hasil) return hasil;
  }
  return null;
}

/** Potongan self.__next_f.push disambung lagi, lalu dicari baris berisi data reader. */
function payloadReader(html: string): RawReader | null {
  let rsc = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,\s*("(?:[^"\\]|\\.)*")\]\)/g)) {
    try {
      rsc += JSON.parse(m[1]) as string;
    } catch {
      // potongan rusak dilewati
    }
  }
  for (const baris of rsc.split('\n')) {
    const isi = baris.match(/^[0-9a-f]+:([[{].*)$/i)?.[1];
    if (!isi?.includes('"initialPages"')) continue;
    try {
      const hasil = cariReader(JSON.parse(isi));
      if (hasil) return hasil;
    } catch {
      // bukan JSON utuh
    }
  }
  return null;
}

/**
 * Alamat gambar (bertanda tangan) ada di data script halaman baca. Yang diambil: semua di folder
 * chapter lama (manga_...), ditambah folder dengan gambar terbanyak untuk format folder lain.
 */
function halamanDari(html: string): Map<string, string> {
  const pola = /(?:https:\/\/siikomik\.com)?\/api\/media\/[^"'\\<> ,()]+?\.(?:webp|jpe?g|png|gif|avif)(?:\?[^"'\\<> ,()]*)?/gi;
  const folder = new Map<string, Map<string, string>>();
  for (const [mentah] of html.replace(/\\\//g, '/').replace(/&amp;/g, '&').matchAll(pola)) {
    const url = new URL(mentah, BASE).href;
    const jalur = url.split('?')[0];
    if (/-\d+x\d+\.\w+$/.test(jalur)) continue; // thumbnail cover
    const induk = jalur.slice(0, jalur.lastIndexOf('/'));
    folder.set(induk, (folder.get(induk) || new Map()).set(jalur, url));
  }
  const terbanyak = [...folder.values()].sort((a, b) => b.size - a.size)[0];
  return new Map(
    [...folder].flatMap(([induk, isi]) => (isi === terbanyak || induk.includes('/legacy/manga_') ? [...isi] : []))
  );
}

export async function chapter(slug: string, ch: string, admin = false): Promise<ChapterData> {
  // Lewat detail supaya filter dewasa juga berlaku di reader, sekaligus untuk prev/next.
  const komik = await detail(slug, admin);
  const kunci = /^chapter-/i.test(ch) ? ch : `chapter-${ch}`;
  const i = komik.chapters.findIndex((c) => c.slug === `${slug}/${kunci}`);
  if (i < 0) throw new Error(`chapter tidak ditemukan: ${slug}/${kunci}`);
  const html = await ambil(`/komik/${slug}/${kunci}/`, 600);

  const reader = payloadReader(html);
  if (reader?.meta?.chapter?.locked) throw new Error(`chapter tidak ditemukan: ${slug}/${kunci}`);
  let halaman = [...(reader?.initialPages?.pages || [])]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((p) => lewatProxy(alamat(p.url)))
    .filter(Boolean);

  // Payload tidak terbaca (struktur berubah): ambil alamat gambar langsung dari HTML.
  if (!halaman.length) {
    const unik = halamanDari(html.replace(/\\u0026/g, '&'));
    const cover = new URL(komik.cover || '/', BASE).searchParams.get('u');
    if (cover) unik.delete(cover.split('?')[0]);
    halaman = [...unik]
      .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
      .map(([, url]) => lewatProxy(url));
  }
  if (!halaman.length) throw new Error('gambar chapter tidak ditemukan');

  const nav = (c?: ChapterSummary): ChapterNav | null => (c ? { slug: c.slug, url: c.url } : null);
  return {
    judul: komik.chapters[i].judul,
    slug: `${slug}/${kunci}`,
    source: SOURCE,
    komik: slug,
    totalGambar: halaman.length,
    gambar: halaman,
    prev: nav(komik.chapters[i + 1]),
    next: nav(komik.chapters[i - 1]),
    url: `${BASE}/komik/${slug}/${kunci}/`,
  };
}
