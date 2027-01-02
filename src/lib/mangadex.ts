/**
 * Sumber : https://mangadex.org (API publik, tanpa login). Wajib mencantumkan MangaDex dan grup penerjemah.
 * Diadaptasi dari scraper "Baca Manga" buatan Valen.
 * Ch: https://whatsapp.com/channel/0029VbExEzGLY6dDHmGgRT1p
 */
import type { ChapterData, ChapterNav, ChapterSummary, ComicCardItem, ComicDetail, GenreItem } from '@/types/comic';
import { opsiCache, rekam } from '@/lib/rekam';
import { formatRelativeTime } from '@/lib/utils';
import { TidakTersedia, dibuang } from '@/lib/blacklist';

const API = 'https://api.mangadex.org';
const WEB = 'https://mangadex.org';
export const MANGADEX_REFERER = `${WEB}/`;
const SOURCE = 'mangadex';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATING = ['safe', 'suggestive'];
const PER_HALAMAN = 30;
const BAHASA_ASAL: Record<string, string[]> = { manga: ['ja'], manhwa: ['ko'], manhua: ['zh', 'zh-hk'] };

type Teks = Record<string, string>;
interface Relasi { type: string; id: string; attributes?: { fileName?: string; name?: string } }
interface Tag { id: string; attributes: { name: Teks; group: string } }
interface Manga {
  id: string;
  attributes: {
    title: Teks; description?: Teks; status?: string; contentRating?: string;
    originalLanguage?: string; tags?: Tag[]; latestUploadedChapter?: string | null;
  };
  relationships?: Relasi[];
}
interface Bab {
  id: string;
  attributes: { chapter: string | null; translatedLanguage: string; readableAt: string };
  relationships?: Relasi[];
}
interface Daftar<T> { data: T[]; total: number }

type Param = Array<[string, string | number]>;
const banyak = (nama: string, isi: string[]): Param => isi.map((v) => [`${nama}[]`, v]);

async function api<T>(path: string, param: Param = [], revalidate = 300): Promise<T> {
  const q = new URLSearchParams(param.map(([k, v]) => [k, String(v)])).toString();
  const url = `${API}${path}${q ? `?${q}` : ''}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Leviathan/1.0' },
    signal: AbortSignal.timeout(10000),
    ...opsiCache(revalidate),
  });
  await rekam(url, res);
  if (res.status === 404) throw new Error(`tidak ditemukan [mangadex]: ${path}`);
  if (!res.ok) throw new Error(`MangaDex HTTP ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

const lewatProxy = (url: string): string => (url ? `/api/image?s=${SOURCE}&u=${encodeURIComponent(url)}` : '');
const rapi = (s = ''): string => (s ? s[0].toUpperCase() + s.slice(1) : '');
const judulDari = (m: Manga): string =>
  m.attributes.title.id || m.attributes.title.en || m.attributes.title['ja-ro'] || Object.values(m.attributes.title)[0] || '';
const tipeDari = (bahasa = ''): string =>
  Object.entries(BAHASA_ASAL).find(([, b]) => b.includes(bahasa))?.[0].replace(/^m/, 'M') || '';
const slugTag = (nama: string): string => nama.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const namaTag = (m: Manga): string[] => (m.attributes.tags || []).map((t) => t.attributes.name.en || '').filter(Boolean);
const coverDari = (m: Manga): string => {
  const file = m.relationships?.find((r) => r.type === 'cover_art')?.attributes?.fileName;
  return file ? lewatProxy(`https://uploads.mangadex.org/covers/${m.id}/${file}.256.jpg`) : '';
};
const nomorBab = (b: Bab): string => b.attributes.chapter || '0';
const labelBab = (b: Bab): string => (b.attributes.chapter ? `Chapter ${b.attributes.chapter}` : 'Oneshot');

function kartu(m: Manga, bab?: Bab): ComicCardItem[] {
  const judul = judulDari(m);
  if (!judul || dibuang(judul, ...namaTag(m))) return [];
  const t = Date.parse(bab?.attributes.readableAt || '');
  return [{
    judul,
    slug: m.id,
    source: SOURCE,
    cover: coverDari(m),
    tipe: tipeDari(m.attributes.originalLanguage),
    status: rapi(m.attributes.status),
    chapterTerbaru: bab ? labelBab(bab) : '',
    update: Number.isFinite(t) ? formatRelativeTime(t) : '',
    waktu: Number.isFinite(t) ? new Date(t).toISOString() : undefined,
    url: `${WEB}/title/${m.id}`,
    dewasa: !RATING.includes(m.attributes.contentRating || ''),
    // Daftar MangaDex sudah memuat semua tag dan rating, tidak perlu cek detail.
    tagLengkap: true,
  }];
}

/** Rilis berbahasa Indonesia terbaru, satu kartu per judul. */
async function rilis(page: number, tipe = '') {
  const LIMIT = 100;
  const bab = await api<Daftar<Bab>>('/chapter', [
    ['limit', LIMIT], ['offset', Math.min((page - 1) * LIMIT, 9900)], ['order[readableAt]', 'desc'],
    ['includeExternalUrl', 0], ['includeEmptyPages', 0], ['includeFutureUpdates', 0],
    ...banyak('translatedLanguage', ['id']), ...banyak('contentRating', RATING),
    ...banyak('originalLanguage', BAHASA_ASAL[tipe.toLowerCase()] || []),
  ], 180);
  const terbaru = new Map<string, Bab>();
  for (const b of bab.data) {
    const id = b.relationships?.find((r) => r.type === 'manga')?.id;
    if (!id) continue;
    const lama = terbaru.get(id);
    if (!lama || Number(nomorBab(b)) > Number(nomorBab(lama))) terbaru.set(id, b);
  }
  if (!terbaru.size) return { hasil: [] as ComicCardItem[], hasMore: false };
  const manga = await api<Daftar<Manga>>('/manga', [
    ['limit', LIMIT], ...banyak('ids', [...terbaru.keys()]), ...banyak('includes', ['cover_art']),
    ...banyak('contentRating', RATING),
  ]);
  const peta = new Map(manga.data.map((m) => [m.id, m]));
  const hasil = [...terbaru].flatMap(([id, b]) => {
    const m = peta.get(id);
    return m ? kartu(m, b) : [];
  });
  return { hasil, hasMore: page * LIMIT < Math.min(bab.total, 10000) };
}

/** Pencarian dan genre: nomor chapter terakhir diambil sekaligus dalam satu permintaan. */
async function cariManga(param: Param) {
  const d = await api<Daftar<Manga>>('/manga', [
    ...param, ...banyak('includes', ['cover_art']), ...banyak('contentRating', RATING),
    ...banyak('availableTranslatedLanguage', ['id']),
  ]);
  const ids = d.data.flatMap((m) => m.attributes.latestUploadedChapter || []);
  const bab = ids.length
    ? (await api<Daftar<Bab>>('/chapter', [['limit', 100], ...banyak('ids', ids)])).data
    : [];
  const peta = new Map(bab.map((b) => [b.id, b]));
  return { hasil: d.data.flatMap((m) => kartu(m, peta.get(m.attributes.latestUploadedChapter || ''))), total: d.total };
}

export const terbaru = async () => (await rilis(1)).hasil;
export const pustaka = (tipe: string, page: number) => rilis(page, tipe);
export const search = async (query: string) =>
  (await cariManga([['title', query], ['limit', PER_HALAMAN], ['order[relevance]', 'desc']])).hasil;

async function semuaTag(): Promise<Tag[]> {
  const d = await api<Daftar<Tag>>('/manga/tag', [], 86400);
  return d.data.filter((t) => ['genre', 'theme'].includes(t.attributes.group) && !dibuang(t.attributes.name.en));
}

export async function genreList(): Promise<GenreItem[]> {
  return (await semuaTag())
    .map((t) => ({ nama: t.attributes.name.en, slug: slugTag(t.attributes.name.en), source: SOURCE }))
    .sort((a, b) => a.nama.localeCompare(b.nama));
}

export async function genre(slug: string, page: number) {
  const tag = (await semuaTag()).find((t) => slugTag(t.attributes.name.en) === slug);
  if (!tag) return { hasil: [] as ComicCardItem[], hasMore: false };
  const offset = (page - 1) * PER_HALAMAN;
  const r = await cariManga([
    ...banyak('includedTags', [tag.id]), ['limit', PER_HALAMAN], ['offset', offset],
    ['order[latestUploadedChapter]', 'desc'],
  ]);
  return { hasil: r.hasil, hasMore: offset + PER_HALAMAN < Math.min(r.total, 10000) };
}

/** Semua chapter. Tiap nomor dipakai sekali: versi Indonesia dulu, kalau tidak ada versi Inggris. */
async function semuaBab(id: string): Promise<Bab[]> {
  const pilih = new Map<string, Bab>();
  for (let offset = 0; offset < 5000; offset += 500) {
    const d = await api<Daftar<Bab>>(`/manga/${id}/feed`, [
      ['limit', 500], ['offset', offset], ['order[chapter]', 'desc'],
      ['includeExternalUrl', 0], ['includeEmptyPages', 0], ['includeFutureUpdates', 0],
      ['includes[]', 'scanlation_group'],
      ...banyak('translatedLanguage', ['id', 'en']), ...banyak('contentRating', [...RATING, 'erotica']),
    ]);
    for (const b of d.data) {
      const lama = pilih.get(nomorBab(b));
      if (!lama || (lama.attributes.translatedLanguage !== 'id' && b.attributes.translatedLanguage === 'id')) {
        pilih.set(nomorBab(b), b);
      }
    }
    if (offset + 500 >= d.total) break;
  }
  return [...pilih.values()].sort((a, b) => Number(nomorBab(b)) - Number(nomorBab(a)));
}

const ringkasBab = (id: string, b: Bab): ChapterSummary => ({
  judul: `${labelBab(b)}${b.attributes.translatedLanguage === 'en' ? ' (EN)' : ''}`,
  chapter: nomorBab(b),
  slug: `${id}/${b.id}`,
  update: formatRelativeTime(Date.parse(b.attributes.readableAt)),
  url: `${WEB}/chapter/${b.id}`,
});

async function info(id: string, admin: boolean): Promise<Manga> {
  if (!UUID.test(id)) throw new Error(`komik tidak ditemukan: ${id}`);
  const m = (await api<{ data: Manga }>(`/manga/${id}`, banyak('includes', ['cover_art', 'author']))).data;
  if (dibuang(judulDari(m), ...namaTag(m)) || (!admin && !RATING.includes(m.attributes.contentRating || ''))) {
    throw new TidakTersedia(`komik tidak ditemukan: ${id}`);
  }
  return m;
}

export async function detail(id: string, admin = false): Promise<ComicDetail> {
  const m = await info(id, admin);
  const bab = await semuaBab(id);
  const genres = (m.attributes.tags || [])
    .filter((t) => t.attributes.name.en)
    .map((t) => ({ nama: t.attributes.name.en, slug: slugTag(t.attributes.name.en) }));
  const grup = [...new Set(bab.flatMap((b) =>
    (b.relationships || []).filter((r) => r.type === 'scanlation_group').map((r) => r.attributes?.name || '')
  ).filter(Boolean))];
  const kredit = `Sumber: MangaDex.${grup.length ? ` Terjemahan: ${grup.join(', ')}.` : ''}`;
  const chapters = bab.map((b) => ringkasBab(id, b));
  return {
    judul: judulDari(m),
    slug: id,
    source: SOURCE,
    cover: coverDari(m),
    tipe: tipeDari(m.attributes.originalLanguage),
    penulis: m.relationships?.find((r) => r.type === 'author')?.attributes?.name || '',
    genreUtama: genres[0]?.nama || '',
    status: rapi(m.attributes.status),
    sinopsis: [m.attributes.description?.id || m.attributes.description?.en || '', kredit].filter(Boolean).join('\n\n'),
    genres,
    totalChapter: chapters.length,
    chapters,
    url: `${WEB}/title/${id}`,
  };
}

export async function chapter(id: string, babId: string, admin = false): Promise<ChapterData> {
  if (!UUID.test(babId)) throw new Error(`chapter tidak ditemukan: ${babId}`);
  // Lewat info() supaya filter dewasa juga berlaku di reader.
  await info(id, admin);
  const bab = await semuaBab(id);
  // Chapter harus milik komik ini, kalau tidak filternya bisa dilewati.
  const i = bab.findIndex((b) => b.id === babId);
  if (i < 0) throw new Error(`chapter tidak ditemukan: ${id}/${babId}`);
  const d = await api<{ baseUrl: string; chapter: { hash: string; data: string[] } }>(`/at-home/server/${babId}`, [], 300);
  const gambar = d.chapter.data.map((f) => lewatProxy(`${d.baseUrl}/data/${d.chapter.hash}/${f}`));
  if (!gambar.length) throw new Error('gambar chapter tidak ditemukan');
  const nav = (b?: Bab): ChapterNav | null => (b ? { slug: `${id}/${b.id}`, url: `${WEB}/chapter/${b.id}` } : null);
  return {
    judul: labelBab(bab[i]),
    slug: `${id}/${babId}`,
    source: SOURCE,
    komik: id,
    totalGambar: gambar.length,
    gambar,
    prev: nav(bab[i + 1]),
    next: nav(bab[i - 1]),
    url: `${WEB}/chapter/${babId}`,
  };
}
