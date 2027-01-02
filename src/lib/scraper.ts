import {
  COMIC_SOURCES,
  DEWASA,
  type ChapterData,
  type ChapterNav,
  type ChapterSummary,
  type ComicCardItem,
  type ComicDetail,
  type ComicSource,
  type GenreComicsResponse,
  type GenreItem,
  type HomeResponse,
  type PustakaResponse,
  type SearchErrorItem,
  type SearchResponse,
} from '@/types/comic';
import { chapterNumber, dedupeComics, interleave, releaseAge, titleKey } from '@/lib/dedupe';
import { labelChapter, nomorDariSlug } from '@/lib/chapterLabel';
import * as mg from '@/lib/mgkomik';
import { getProxyBase } from '@/lib/proxy';
import * as shini from '@/lib/shinigami';
import * as hatsu from '@/lib/hatsu';
import * as sii from '@/lib/siikomik';
import * as kc from '@/lib/komikcast';
import * as md from '@/lib/mangadex';
import { cached } from '@/lib/d1cache';
import { KS_BASE, tanggalIso, waktuDariHtml } from '@/lib/komikstation';
import { bacaVonis, simpanVonis } from '@/lib/vonis';
import { TidakTersedia, catat, diblokir, dibuang, saringBlacklist } from '@/lib/blacklist';
import { after } from 'next/server';
import { denganRekaman, opsiCache, rekam, type Rekaman } from '@/lib/rekam';

/** Nilai `source` untuk gabungan semua server. */
const SEMUA = 'semua';

const BASE = 'https://v1.ryukomik.com';
/** Domain lama, jadi portal mulai 2 Januari. Hanya cadangan kalau v1 gagal. */
const BASE_LAMA = 'https://ryukomik.com';
const API = 'https://api.ryukomik.com';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const REQUEST_TIMEOUT_MS = 10000;
const MAX_RETRY = 2;

export const SOURCES = COMIC_SOURCES;

function fromCode(code: number, raw: string): string {
  return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : raw;
}

function decode(s = ''): string {
  let out = String(s);
  for (let i = 0; i < 2; i++) {
    out = out
      .replace(/&#x([0-9a-f]+);/gi, (raw, h: string) => fromCode(parseInt(h, 16), raw))
      .replace(/&#(\d+);/g, (raw, d: string) => fromCode(Number(d), raw))
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
  }
  return out.trim();
}

function teks(html = ''): string[] {
  return decode(
    String(html)
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, '\n')
  )
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
}

async function ambilSatu(url: string, revalidate: number, referer: string, langsung: boolean): Promise<Response> {
  let last: unknown;
  const isApi = url.startsWith(API) || url.includes('/api/');
  const proxyBase = langsung ? '' : getProxyBase();
  const proxySecret = process.env.CF_PROXY_SECRET?.trim();
  const mode = proxyBase ? 'proxy' : 'direct';

  const fetchUrl = proxyBase
    ? `${proxyBase}/?url=${encodeURIComponent(url)}`
    : url;

  const headers: Record<string, string> = proxyBase
    ? {
        ...(proxySecret ? { 'x-proxy-key': proxySecret } : {}),
      }
    : {
        'User-Agent': UA,
        Accept: isApi
          ? 'application/json, text/plain, */*'
          : 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        Referer: referer,
        'Cache-Control': 'no-cache',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': isApi ? 'empty' : 'document',
        'Sec-Fetch-Mode': isApi ? 'cors' : 'navigate',
        'Sec-Fetch-Site': 'same-site',
      };

  for (let i = 0; i < MAX_RETRY; i++) {
    try {
      const r = await fetch(fetchUrl, {
        headers,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        ...opsiCache(revalidate),
      });
      await rekam(url, r);
      if (r.status === 404) {
        throw new Error(`tidak ditemukan [${mode}]: ${url}`);
      }
      if (!r.ok) {
        throw new Error(`HTTP ${r.status} [${mode}]: ${url}`);
      }
      return r;
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      if (/tidak ditemukan/.test(msg)) break;
      if (i < MAX_RETRY - 1) {
        await new Promise((res) => setTimeout(res, 500 * (i + 1)));
      }
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

/** Halaman Ryu asli punya link internal; halaman portal/parkir tidak. */
const HALAMAN_RYU = /["'\\]\/(komik|chapter|genre)[\/?"'\\]/;

/** URL Ryu dicoba di v1 dulu (proxy lalu langsung), baru domain lama. */
async function ambil(url: string, revalidate = 300, referer = `${BASE}/`, langsung = false): Promise<Response> {
  if (!url.startsWith(`${BASE}/`)) return ambilSatu(url, revalidate, referer, langsung);

  const jalur = getProxyBase() ? [false, true] : [true];
  let gagal: unknown;
  for (const domain of [BASE, BASE_LAMA]) {
    for (const tanpaProxy of jalur) {
      try {
        const r = await ambilSatu(domain + url.slice(BASE.length), revalidate, `${domain}/`, tanpaProxy);
        const html = r.headers.get('content-type')?.includes('text/html');
        if (html && !HALAMAN_RYU.test(await r.clone().text())) {
          throw new Error(`halaman bukan situs komik: ${domain}`);
        }
        return r;
      } catch (e) {
        gagal = e;
      }
    }
  }
  throw gagal;
}

const ambilHtml = async (url: string, revalidate = 300): Promise<string> =>
  (await ambil(url, revalidate)).text();

const ambilJson = async <T = unknown>(
  url: string,
  revalidate = 300
): Promise<T> => (await ambil(url, revalidate)).json() as Promise<T>;

/** Lewat proxy dulu (kalau diset), lalu coba langsung kalau proxy menolak domain ini. */
async function htmlMg(path: string, revalidate = 300): Promise<string> {
  const url = `${mg.MG_BASE}${path}`;
  const referer = `${mg.MG_BASE}/`;
  try {
    return await (await ambil(url, revalidate, referer)).text();
  } catch (e) {
    if (!getProxyBase()) throw e;
    return (await ambil(url, revalidate, referer, true)).text();
  }
}

function slugAman(slug: string): string {
  if (!/^[\w%.~-]+$/.test(slug) || /^\.+$/.test(slug)) throw new Error(`slug tidak ditemukan: ${slug}`);
  return encodeURIComponent(decodeURIComponent(slug));
}

/**
 * Sumber yang tidak memberi nomor chapter atau waktu rilis di daftar dicek lewat
 * halaman detail, hanya untuk judul yang kembar (dibatasi supaya tetap cepat).
 */
async function pilihTerbaik(items: ComicCardItem[]): Promise<ComicCardItem[]> {
  const tenggat = Date.now() + BATAS_CEK_MS;
  const grup = new Map<string, ComicCardItem[]>();
  for (const item of items) {
    const key = titleKey(item.judul);
    if (key) grup.set(key, [...(grup.get(key) || []), item]);
  }
  const perluCek = [...grup.values()]
    .filter((g) => new Set(g.map((x) => x.source)).size > 1)
    .flatMap((g) => {
      const max = Math.max(-1, ...g.map((x) => chapterNumber(x) ?? -1));
      // Waktu rilis hanya perlu untuk kandidat chapter tertinggi.
      return g.filter((x) => {
        const n = chapterNumber(x);
        return !x.dewasa && (n === null || (n >= max && releaseAge(x) === null));
      });
    })
    .slice(0, 24);

  const lengkap = new Map<ComicCardItem, ComicCardItem>();
  for (let i = 0; i < perluCek.length && Date.now() < tenggat; i += 6) {
    await Promise.all(
      perluCek.slice(i, i + 6).map(async (x) => {
        try {
          const d = await sebelum(detail(x.source, x.slug), tenggat, null);
          const terbaru = d?.chapters[0];
          if (d && terbaru) {
            lengkap.set(x, {
              ...x,
              chapterTerbaru: terbaru.judul,
              jumlahChapter: d.totalChapter,
              update: releaseAge(x) === null ? terbaru.update : x.update,
            });
          }
        } catch {
          // tetap pakai data daftar
        }
      })
    );
  }
  return dedupeComics(items.map((x) => lengkap.get(x) || x));
}

/** Hasil cek per judul, disimpan sebentar supaya beranda tidak mengecek ulang terus. */
interface Lengkap {
  tipe: string;
  chapter: string;
  update: string;
}

const layakCache = new Map<string, { info: Lengkap | null; sampai: number }>();

/** Isi yang kosong dari detail. Chapter dan waktu diambil sepasang supaya cocok. */
function lengkapi(x: ComicCardItem, d: Lengkap): ComicCardItem {
  const kurang = !x.chapterTerbaru || !x.update;
  return {
    ...x,
    tipe: d.tipe || x.tipe,
    chapterTerbaru: (kurang && d.chapter) || x.chapterTerbaru,
    update: (kurang && d.update) || x.update,
  };
}

/** Batas waktu menunggu cek. Lewat dari ini kartu tampil tanpa sampul, ceknya lanjut di belakang. */
const BATAS_CEK_MS = 3500;
/** Detail yang dibuka bersamaan. */
const MAKS_CEK_BARENG = 8;

function sebelum<T, C>(janji: Promise<T>, tenggat: number, cadangan: C): Promise<T | C> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const habis = new Promise<C>((res) => {
    timer = setTimeout(res, Math.max(0, tenggat - Date.now()), cadangan);
  });
  return Promise.race([janji, habis]).finally(() => clearTimeout(timer));
}

let berjalan = 0;
const antre: Array<() => void> = [];
async function bergiliran<T>(kerja: () => Promise<T>): Promise<T> {
  while (berjalan >= MAKS_CEK_BARENG) await new Promise<void>((res) => antre.push(res));
  berjalan++;
  try {
    return await kerja();
  } finally {
    berjalan--;
    antre.shift()?.();
  }
}

const tanpaSampul = (x: ComicCardItem): ComicCardItem => ({ ...x, belum: true, cover: '', sinopsis: '' });
/** Daftar yang masih punya kartu belum dicek tidak disimpan di cache. */
const tuntas = (list: ComicCardItem[]): boolean => list.every((x) => !x.belum);

/** Buka detail: isi data kartu yang kosong, sekaligus ketahuan kalau 18+. null = judul sudah tidak ada. */
async function cekDetail(x: ComicCardItem): Promise<ComicCardItem | null> {
  const kunci = `${x.source}/${x.slug}`;
  let info: Lengkap | null = null;
  try {
    const d = await detail(x.source, x.slug);
    const terbaru = d.chapters[0];
    info = { tipe: d.tipe, chapter: terbaru?.judul || '', update: terbaru?.update || '' };
    await simpanVonis(kunci, false);
  } catch (e) {
    if (e instanceof TidakTersedia) {
      // Judul yang sama di server lain ikut diblokir.
      const judul = titleKey(x.judul);
      if (judul) catat(`judul:${judul}`);
      await simpanVonis(kunci, true);
      return { ...x, dewasa: true };
    }
    // Gagal dicek (jaringan dan sejenisnya): sampulnya jangan ditampilkan dulu.
    if (!(e instanceof Error && /tidak ditemukan/.test(e.message))) return tanpaSampul(x);
  }
  if (layakCache.size > 2000) layakCache.clear();
  const umur = info && !info.chapter ? 120_000 : 3600_000;
  layakCache.set(kunci, { info, sampai: Date.now() + umur });
  return info && lengkapi(x, info);
}

/** Jam rilis KomikStation. Hanya dipakai kalau tanggalnya cocok dengan tanggal di daftar. */
async function jamKomikstation(x: ComicCardItem, tanggal: string): Promise<string> {
  return cached(
    `ks-waktu:${x.slug}:${tanggal}`,
    60 * 60_000,
    async () => {
      const url = `${KS_BASE}/manga/${slugAman(x.slug)}/`;
      // Proxy dulu, lalu langsung kalau proxy menolak domain ini.
      const res = await ambil(url, 600, `${KS_BASE}/`).catch(() => ambil(url, 600, `${KS_BASE}/`, true));
      const waktu = waktuDariHtml(await res.text());
      return waktu.startsWith(tanggal) ? waktu : '';
    },
    Boolean,
    7 * 24 * 60 * 60_000
  );
}

/** Lengkapi `waktu` kartu KomikStation. Yang lambat diteruskan di belakang, kartunya tetap pakai tanggal. */
async function isiJam(items: ComicCardItem[]): Promise<ComicCardItem[]> {
  const tenggat = Date.now() + BATAS_CEK_MS;
  const berlangsung: Array<Promise<unknown>> = [];
  const hasil = await Promise.all(
    items.map(async (x) => {
      const tanggal = x.source === 'komikstation' && !x.dewasa ? tanggalIso(x.update) : '';
      if (!tanggal) return x;
      const janji = bergiliran(() => jamKomikstation(x, tanggal)).catch(() => '');
      berlangsung.push(janji);
      const waktu = await sebelum(janji, tenggat, '');
      return waktu ? { ...x, waktu } : x;
    })
  );
  const sisa = () => Promise.allSettled(berlangsung);
  try {
    after(sisa);
  } catch {
    void sisa(); // di luar konteks request
  }
  return hasil;
}

/**
 * Ambil sampai `limit` kartu. Sampul hanya keluar kalau judulnya sudah lolos cek 18+.
 * Judul yang pernah dicek langsung dipakai hasilnya, hanya judul baru yang ditunggu.
 */
async function saring(items: ComicCardItem[], limit: number): Promise<ComicCardItem[]> {
  const tenggat = Date.now() + BATAS_CEK_MS;
  const berlangsung: Array<Promise<unknown>> = [];
  const cek = async (x: ComicCardItem): Promise<ComicCardItem | null> => {
    if (x.dewasa || diblokir(x.source, x.slug, x.judul)) return { ...x, dewasa: true };
    const lama = layakCache.get(`${x.source}/${x.slug}`);
    if (lama && lama.sampai > Date.now()) return lama.info && lengkapi(x, lama.info);
    const lengkap = Boolean(x.chapterTerbaru && x.update);
    // Daftar Server 7 membawa tag yang sama persis dengan detailnya.
    if (lengkap && x.tagLengkap) return x;
    const vonis = await sebelum(bacaVonis(`${x.source}/${x.slug}`), tenggat, undefined);
    if (vonis === true) return { ...x, dewasa: true };
    if (vonis === false && lengkap) return x;
    const janji = bergiliran(() => cekDetail(x));
    berlangsung.push(janji);
    // Yang sudah lolos sebelumnya tetap bersampul walau ceknya belum selesai.
    return sebelum(janji, tenggat, vonis === false ? x : tanpaSampul(x));
  };
  const hasil: ComicCardItem[] = [];
  for (let i = 0; i < items.length && hasil.filter((x) => !x.dewasa).length < limit; i += 12) {
    const layak = await Promise.all(items.slice(i, i + 12).map(cek));
    hasil.push(...layak.filter((x): x is ComicCardItem => x !== null));
  }
  // Cek yang belum selesai diteruskan setelah respons terkirim.
  const sisa = () => Promise.allSettled(berlangsung);
  try {
    after(sisa);
  } catch {
    void sisa(); // di luar konteks request
  }
  // Chapter bisa baru terisi saat dicek, jadi judul kembar disaring sekali lagi.
  return isiJam(saringBlacklist(dedupeComics(hasil)).slice(0, limit));
}

export function coverAsli(src = ''): string {
  const decoded = decode(src);
  if (!decoded) return '';
  try {
    const u = new URL(decoded, BASE);
    const inner = u.searchParams.get('u');
    if (u.pathname === '/api/cover' && inner) return inner;
    // path relatif dijadikan alamat penuh, kalau tidak gambarnya dicari di domain kita
    return u.href;
  } catch {
    // ignore malformed URL
  }
  return decoded;
}

function parseKartu(html: string): ComicCardItem[] {
  const hasil: ComicCardItem[] = [];
  const seen = new Set<string>();
  const re = /<a[^>]+href="(\/komik\/([^/"]+)\/([^"?]+))"[^>]*>([\s\S]*?)<\/a>/g;
  let m: RegExpExecArray | null;

  while ((m = re.exec(html))) {
    const [, path, source, slug, isi] = m;
    // Server Kiryuu sudah diganti Komikcast, kartunya di halaman Ryu dilewati.
    if (source === 'kiryuu' || seen.has(path)) continue;
    seen.add(path);

    const img = isi.match(/<img[^>]+src="([^"]+)"/);
    const alt = isi.match(/<img[^>]+alt="([^"]*)"/);
    const baris = teks(isi);
    const dewasa = baris.some((x) => DEWASA.test(x) && x.length <= 6);
    const judul =
      decode(alt?.[1] || '') ||
      baris.find((x) => !/^(MAN|KR|CN|JP|HOT|18\+)$/.test(x)) ||
      '';
    const chapter = labelChapter(baris);
    const update = baris.find((x) => /lalu$/i.test(x)) || '';
    const badge = baris.find((x) => /^(KR|CN|JP)$/.test(x)) || '';
    const tipeMap: Record<string, string> = {
      KR: 'Manhwa',
      JP: 'Manga',
      CN: 'Manhua',
    };

    hasil.push({
      judul,
      slug: decodeURIComponent(slug),
      source,
      cover: coverAsli(img?.[1] || ''),
      tipe: tipeMap[badge] || '',
      chapterTerbaru: chapter,
      update,
      url: BASE + path,
      dewasa,
    });
  }

  return hasil;
}

const MENIT_MS = 60_000;

export const home = async (limit = 12): Promise<HomeResponse> => {
  const d = await cached(`v5:home:${limit}`, 5 * MENIT_MS, () => homeLangsung(limit), (d) => d.update.length > 0 && tuntas([...d.update, ...d.projectUpdate, ...Object.values(d.populer).flat()]));
  const { manga, manhwa, manhua } = d.populer;
  return {
    update: saringBlacklist(d.update),
    projectUpdate: saringBlacklist(d.projectUpdate),
    populer: { manga: saringBlacklist(manga), manhwa: saringBlacklist(manhwa), manhua: saringBlacklist(manhua) },
  };
};

async function homeLangsung(limit: number): Promise<HomeResponse> {
  const [ryu, mgk, baru, top, hBaru, hProyek, hUnggulan, sProyek, sBaru, kBaru, kTop, dBaru] = await Promise.allSettled([
    homeRyu(limit),
    htmlMg('/', 300),
    shini.terbaru(limit),
    shini.populer(),
    hatsu.terbaru(),
    hatsu.proyek(limit),
    hatsu.unggulan(),
    shini.proyek(1, limit),
    sii.terbaru(),
    kc.terbaru(),
    kc.populer(),
    md.terbaru(),
  ]);
  const semuaGagal = [ryu, mgk, baru, top, hBaru, hProyek, hUnggulan, sProyek, sBaru, kBaru, kTop, dBaru].every((r) => r.status === 'rejected');
  if (semuaGagal && ryu.status === 'rejected') throw ryu.reason;
  const isi = (r: PromiseSettledResult<ComicCardItem[]>) => (r.status === 'fulfilled' ? r.value : []);
  const shiniBaru = baru.status === 'fulfilled' ? baru.value : [];
  const shiniTop = top.status === 'fulfilled' ? top.value : [];

  const dasar: HomeResponse =
    ryu.status === 'fulfilled'
      ? ryu.value
      : { update: [], projectUpdate: [], populer: { manga: [], manhwa: [], manhua: [] } };
  const html = mgk.status === 'fulfilled' ? mgk.value : '';
  const trending = mg.parseTrending(html);

  const gabung = async (...daftar: ComicCardItem[][]) =>
    saring(await pilihTerbaik(interleave(daftar)), limit);
  const populer = (t: 'Manga' | 'Manhwa' | 'Manhua', a: ComicCardItem[]) =>
    gabung(a, ...[trending, isi(hUnggulan), shiniTop, isi(kTop)].map((l) => l.filter((x) => x.tipe === t)));

  const [update, projectUpdate, manga, manhwa, manhua] = await Promise.all([
    gabung(dasar.update, mg.parseCards(html, '#updates'), isi(hBaru), shiniBaru, isi(sBaru).slice(0, limit), isi(kBaru).slice(0, limit), isi(dBaru).slice(0, limit)),
    gabung(dasar.projectUpdate, mg.parseCards(html, '#projectSec'), isi(hProyek), sProyek.status === 'fulfilled' ? sProyek.value.hasil : []),
    populer('Manga', dasar.populer.manga),
    populer('Manhwa', dasar.populer.manhwa),
    populer('Manhua', dasar.populer.manhua),
  ]);

  return { update, projectUpdate, populer: { manga, manhwa, manhua } };
}

async function homeRyu(limit: number): Promise<HomeResponse> {
  const html = await ambilHtml(`${BASE}/`, 300);
  const kepala = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => ({
    nama: teks(m[1]).join(' ').toLowerCase(),
    pos: m.index ?? 0,
  }));

  const bagian = (nama: string): ComicCardItem[] => {
    const i = kepala.findIndex((k) => k.nama === nama);
    if (i < 0) return [];
    const akhir = kepala[i + 1]?.pos ?? html.length;
    return parseKartu(html.slice(kepala[i].pos, akhir)).slice(0, limit);
  };

  return {
    update: bagian('update'),
    projectUpdate: bagian('project update'),
    populer: {
      manga: bagian('manga'),
      manhwa: bagian('manhwa'),
      manhua: bagian('manhua'),
    },
  };
}

export const terbaru = async (limit = 24): Promise<ComicCardItem[]> =>
  saringBlacklist(await cached(`v5:terbaru:${limit}`, 3 * MENIT_MS, () => terbaruLangsung(limit), (d) => d.length > 0 && tuntas(d)));

async function terbaruLangsung(limit: number): Promise<ComicCardItem[]> {
  const [ryu, mgk, sg, hs, sk, kb, mx] = await Promise.allSettled([
    ambilHtml(`${BASE}/terbaru`, 180),
    htmlMg('/', 180),
    shini.terbaru(limit),
    hatsu.terbaru(),
    sii.terbaru(),
    kc.terbaru(),
    md.terbaru(),
  ]);
  if ([ryu, mgk, sg, hs, sk, kb, mx].every((r) => r.status === 'rejected') && ryu.status === 'rejected') throw ryu.reason;
  const gabung = interleave([
    ryu.status === 'fulfilled' ? parseKartu(ryu.value) : [],
    mgk.status === 'fulfilled' ? mg.parseCards(mgk.value, '#updates') : [],
    hs.status === 'fulfilled' ? hs.value : [],
    sg.status === 'fulfilled' ? sg.value : [],
    sk.status === 'fulfilled' ? sk.value.slice(0, limit) : [],
    kb.status === 'fulfilled' ? kb.value.slice(0, limit) : [],
    mx.status === 'fulfilled' ? mx.value.slice(0, limit) : [],
  ]);
  return saring(await pilihTerbaik(gabung), limit);
}

/** Link "lihat semua" di dalam section Project, dibaca dari halaman aslinya. */
function linkProject(potongan: string): string {
  return potongan.match(/<a[^>]+href="(\/(?!komik\/|chapter\/)[^"#]*project[^"#]*)"/i)?.[1]?.replace(/&amp;/g, '&') || '';
}

const halamanKe = (path: string, page: number): string =>
  page > 1 ? `${path}${path.includes('?') ? '&' : '?'}page=${page}` : path;

interface HasilProject {
  hasil: ComicCardItem[];
  hasMore: boolean;
}

async function projectRyu(page: number): Promise<HasilProject> {
  const html = await ambilHtml(`${BASE}/`, 300);
  const awal = html.search(/<h2[^>]*>(?:(?!<\/h2>)[\s\S])*?project/i);
  const akhir = awal < 0 ? -1 : html.indexOf('<h2', awal + 3);
  const bagian = awal < 0 ? '' : html.slice(awal, akhir < 0 ? html.length : akhir);
  const path = linkProject(bagian);
  // Tanpa halaman daftar project, yang tersedia hanya isi section di beranda.
  if (!path) return { hasil: page === 1 ? parseKartu(bagian) : [], hasMore: false };
  const daftar = await ambilHtml(`${BASE}${halamanKe(path, page)}`, 300);
  const hasil = parseKartu(daftar);
  return { hasil, hasMore: hasil.length > 0 && new RegExp(`[?&]page=${page + 1}(?!\\d)`).test(daftar) };
}

async function projectMg(page: number): Promise<HasilProject> {
  const html = await htmlMg('/', 300);
  const mulai = html.indexOf('id="projectSec"');
  const bagian = mulai < 0 ? '' : html.slice(mulai, html.indexOf('</section>', mulai) + 1 || html.length);
  const path = linkProject(bagian);
  if (!path) return { hasil: page === 1 ? mg.parseCards(html, '#projectSec') : [], hasMore: false };
  const daftar = await htmlMg(halamanKe(path, page), 300);
  const hasil = mg.parseCards(daftar);
  return { hasil, hasMore: hasil.length > 0 && mg.hasNextPage(daftar, page) };
}

const HATSU_PER_HALAMAN = 60;

/** Project gabungan semua server yang punya project, tanpa batas jumlah total (dimuat per halaman). */
export const project = async (page = 1): Promise<HasilProject & { gagal: string[] }> => {
  const d = await cached(`v5:project:${page}`, 3 * MENIT_MS, () => projectLangsung(page), (d) => d.hasil.length > 0 && !d.gagal.length && tuntas(d.hasil));
  return { ...d, hasil: saringBlacklist(d.hasil) };
};

async function projectLangsung(page: number): Promise<HasilProject & { gagal: string[] }> {
  const sumber: Array<[string, Promise<HasilProject>]> = [
    ['Ryu', projectRyu(page)],
    ['Server 6', projectMg(page)],
    ['Server 7', shini.proyek(page)],
    [
      'Server 8',
      hatsu.proyek(HATSU_PER_HALAMAN, page).then((hasil) => ({ hasil, hasMore: hasil.length >= HATSU_PER_HALAMAN })),
    ],
  ];
  const per = await Promise.allSettled(sumber.map(([, janji]) => janji));
  const ok = per.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!ok.length) throw new Error('semua server gagal memuat project');
  const gabung = await pilihTerbaik(interleave(ok.map((r) => r.hasil)));
  return {
    hasil: await saring(gabung, gabung.length),
    hasMore: ok.some((r) => r.hasMore),
    gagal: sumber.flatMap(([nama], i) => (per[i].status === 'rejected' ? [nama] : [])),
  };
}

interface RawSearchItem {
  slug?: string;
  detail_link?: string;
  link?: string;
  title?: string;
  judul?: string;
  image?: string;
  cover?: string;
  type?: string;
  type_genre?: string;
  status?: string;
  rating?: string;
  update?: string;
  info?: string;
  chapter_terbaru?: string;
  description?: string;
  is_adult?: boolean;
}

/** Sebagian sumber menulis "Bab 12", disamakan jadi "Chapter 12". */
const seragam = (s: string): string => s.replace(/^bab\b/i, 'Chapter');

/** Teks waktu rilis: "3 jam lalu" atau tanggal. */
const WAKTU = /(\blalu$|^\d{4}-\d{2}-\d{2}|^\d{1,2}[ /-](\d{1,2}|[a-z]{3,})[ /-]\d{2,4}$|^(jan|feb|mar|apr|may|mei|jun|jul|aug|agu|agt|sep|oct|okt|nov|dec|des)[a-z]*\.? \d{1,2},? \d{4}$)/i;

function slugDari(item: RawSearchItem): string {
  if (item.slug) return item.slug;
  const link = item.detail_link || item.link || '';
  return link.split('/').filter(Boolean).pop() || '';
}

function normalItem(item: RawSearchItem, source: string): ComicCardItem {
  const slug = slugDari(item);
  const update = decode(item.update || '');
  const chapter = seragam(
    decode(item.chapter_terbaru || '') || (/^(chapter|ch\.|bab)\s*[\d.]+/i.test(update) ? update : '')
  );
  return {
    judul: decode(item.title || item.judul || ''),
    slug,
    source,
    cover: coverAsli(item.image || item.cover || ''),
    tipe: decode(item.type || item.type_genre || ''),
    status: decode(item.status || ''),
    rating: decode(item.rating || ''),
    chapterTerbaru: chapter,
    update: WAKTU.test(update) ? update : '',
    sinopsis: decode(item.description || (chapter || WAKTU.test(update) ? '' : update)),
    url: `${BASE}/komik/${source}/${slug}`,
    dewasa: Boolean(item.is_adult),
  };
}

export function isValidSource(s: string): s is ComicSource {
  return (COMIC_SOURCES as readonly string[]).includes(s);
}

export async function search(
  query: string,
  { source, limit = 60, gabung = true }: { source?: string; limit?: number; gabung?: boolean } = {}
): Promise<SearchResponse> {
  if (!query?.trim()) throw new Error('query kosong');

  const daftar: string[] =
    source && isValidSource(source) ? [source] : [...SOURCES];
  const per = await Promise.all(
    daftar.map(async (s): Promise<ComicCardItem[] | SearchErrorItem> => {
      try {
        if (s === 'mgkomik') {
          return mg.parseCards(await htmlMg(`/search/?q=${encodeURIComponent(query)}`, 120));
        }
        if (s === 'shinigami') return await shini.search(query);
        if (s === 'hatsu') return await hatsu.search(query);
        if (s === 'siikomik') return await sii.search(query);
        if (s === 'komikcast') return await kc.search(query);
        if (s === 'mangadex') return await md.search(query);
        const url =
          s === 'project'
            ? `${BASE}/api/project/search?q=${encodeURIComponent(query)}`
            : `${API}/${s}/search?q=${encodeURIComponent(query)}`;
        const j = await ambilJson<{ data?: RawSearchItem[] }>(url, 120);
        return (j.data || [])
          .map((x) => normalItem(x, s))
          .filter((x) => x.judul && x.slug);
      } catch (e) {
        return {
          gagal: s,
          error: e instanceof Error ? e.message : String(e),
        };
      }
    })
  );

  const hasil: ComicCardItem[] = [];
  const gagal: SearchErrorItem[] = [];
  const seen = new Set<string>();

  for (const x of per) {
    if (!Array.isArray(x)) {
      gagal.push(x);
      continue;
    }
    for (const item of x) {
      const kunci = `${item.source}/${item.slug}`;
      if (seen.has(kunci)) continue;
      seen.add(kunci);
      hasil.push(item);
    }
  }

  // Judul paling cocok dulu, lalu chapter terbanyak.
  const q = titleKey(query);
  const cocok = (x: ComicCardItem) => {
    const k = titleKey(x.judul);
    return k === q ? 0 : k.startsWith(q) ? 1 : k.includes(q) ? 2 : 3;
  };
  const unik = (gabung ? await pilihTerbaik(hasil) : hasil).sort(
    (a, b) => cocok(a) - cocok(b) || (chapterNumber(b) ?? -1) - (chapterNumber(a) ?? -1)
  );

  const tampil = gabung ? await saring(unik, limit) : saringBlacklist(unik).slice(0, limit);

  return {
    query,
    total: tampil.length,
    hasil: tampil,
    ...(gagal.length ? { gagal } : {}),
  };
}

function pisahKomik(a: string, b?: string): { source: string; slug: string } {
  if (b) return { source: a, slug: b.replace(/^\/+|\/+$/g, '') };
  const m = String(a).match(/\/komik\/([^/]+)\/([^/?#]+)/);
  if (m) return { source: m[1], slug: decodeURIComponent(m[2]) };
  return { source: 'komikcast', slug: String(a).replace(/^\/+|\/+$/g, '') };
}

interface ComicSeriesLd {
  '@type'?: string;
  name?: string;
  image?: string;
  description?: string;
  genre?: string[];
  '@graph'?: ComicSeriesLd[];
}

export async function detail(a: string, b?: string): Promise<ComicDetail> {
  const { source, slug } = pisahKomik(a, b);
  const tolak = () => new TidakTersedia(`komik tidak ditemukan: ${slug}`);
  if (diblokir(source, slug)) throw tolak();
  // Sinopsis dan daftar chapter lama langsung ditampilkan (sampai 7 hari), diperbarui di belakang.
  const d = await cached(
    `v3:detail:${source}/${slug}`,
    5 * MENIT_MS,
    () => detailLangsung(a, b),
    (d) => d.chapters.length > 0,
    7 * 24 * 60 * MENIT_MS
  ).catch((e) => {
    if (e instanceof TidakTersedia) {
      catat(`${source}/${slug}`);
      void simpanVonis(`${source}/${slug}`, true);
    }
    throw e;
  });
  // Blacklist manual dan aturan baru juga berlaku untuk data lama di cache.
  if (diblokir(source, slug, d.judul) || dibuang(d.judul, ...d.genres.map((g) => g.nama))) throw tolak();
  return d;
}

async function detailLangsung(a: string, b?: string): Promise<ComicDetail> {
  const d = await detailMentah(a, b);
  if (d.genres.some((g) => DEWASA.test(g.nama) || dibuang(g.nama)) || /(18|21)\+/.test(d.judul) || dibuang(d.judul)) {
    throw new TidakTersedia(`komik tidak ditemukan: ${d.slug}`);
  }
  return d;
}

async function detailMentah(a: string, b?: string, admin = false): Promise<ComicDetail> {
  const { source, slug } = pisahKomik(a, b);
  if (source === 'shinigami') return shini.detail(slug, admin);
  if (source === 'hatsu') return hatsu.detail(slug, admin);
  if (source === 'siikomik') return sii.detail(slug, admin);
  if (source === 'komikcast') return kc.detail(slug, admin);
  if (source === 'mangadex') return md.detail(slug, admin);
  // Server lama: bookmark/riwayat Kiryuu tidak diteruskan ke Ryu lagi.
  if (source === 'kiryuu') throw new Error(`komik tidak ditemukan: ${slug}`);
  if (source === 'mgkomik') {
    const aman = slugAman(slug);
    return mg.parseDetail(await htmlMg(`/komik/${aman}/`, 300), aman);
  }
  const url = `${BASE}/komik/${source}/${slug}`;
  const html = await ambilHtml(url, 300);

  let ld: ComicSeriesLd = {};
  for (const m of html.matchAll(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
  )) {
    try {
      const j = JSON.parse(m[1]) as ComicSeriesLd;
      const graph = j['@graph'] || [j];
      const seri = graph.find((x) => x['@type'] === 'ComicSeries');
      if (seri) ld = seri;
    } catch {
      // ignore invalid ld+json block
    }
  }

  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const chip = html.match(/rk-chip[^>]*>([\s\S]*?)<\/span>/);
  const penulis = html.match(/text-white\/65 truncate">([\s\S]*?)<\/span>/);
  const barisStatus = html.match(/flex gap-3 mt-1\.5[^>]*>([\s\S]*?)<\/div>/);
  const statusTeks = barisStatus ? teks(barisStatus[1]) : [];
  // Hanya <p> sinopsis: class "leading-relaxed" juga bisa ada di elemen pembungkus halaman.
  const sinopsis = html.match(
    /<p\b[^>]*\bleading-relaxed\b[^>]*>((?:(?!<p\b)[\s\S])*?)<\/p>/
  );
  const ogCover = html.match(/property="og:image" content="([^"]+)"/);

  const genres: GenreItem[] = [];
  const gSeen = new Set<string>();
  for (const m of html.matchAll(
    /<a[^>]+href="\/genre\/([^"?]+)(?:\?[^"]*)?"[^>]*>([\s\S]*?)<\/a>/g
  )) {
    if (gSeen.has(m[1])) continue;
    gSeen.add(m[1]);
    genres.push({
      nama: teks(m[2]).join(' '),
      slug: m[1],
      url: `${BASE}/genre/${m[1]}?source=${source}`,
    });
  }

  const chapters: ChapterSummary[] = [];
  const cSeen = new Set<string>();
  const tanpaLabel: ChapterSummary[] = [];
  const reCh = new RegExp(
    `<a[^>]+href="(?:https?://[^/"]+)?(/chapter/${source}/([^"]+))"[^>]*>([\\s\\S]*?)</a>`,
    'g'
  );
  let m: RegExpExecArray | null;
  while ((m = reCh.exec(html))) {
    const [, path, chSlug, isi] = m;
    if (cSeen.has(path)) continue;
    const baris = teks(isi);
    const label = labelChapter(baris);
    const nomor = label.replace('Chapter ', '') || nomorDariSlug(chSlug);
    if (!nomor) continue;
    if (label) cSeen.add(path);
    (label ? chapters : tanpaLabel).push({
      judul: label || `Chapter ${nomor}`,
      chapter: nomor,
      slug: decodeURIComponent(chSlug),
      update: baris.find((x) => WAKTU.test(x)) || '',
      url: BASE + path,
    });
  }

  // Tidak ada satu pun link berlabel: pakai nomor dari slug, terbaru di atas.
  if (!chapters.length) {
    const unik = new Map(tanpaLabel.map((c) => [c.slug, c]));
    chapters.push(...[...unik.values()].sort((x, y) => Number(y.chapter) - Number(x.chapter)));
  }

  const bersih = (x?: string): string =>
    !x || x === '-' || /^tidak diketahui$/i.test(x) ? '' : x;

  return {
    judul: decode(ld.name || teks(h1?.[1] || '').join(' ')),
    slug,
    source,
    cover: coverAsli(ld.image || ogCover?.[1] || ''),
    tipe: bersih(decode(chip ? teks(chip[1]).join(' ') : '')),
    penulis: bersih(decode(penulis ? teks(penulis[1]).join(' ') : '')),
    genreUtama: bersih(statusTeks[0] || ''),
    status: bersih(statusTeks[1] || ''),
    sinopsis: decode(
      sinopsis ? teks(sinopsis[1]).join('\n') : ld.description || ''
    ),
    genres: genres.length
      ? genres
      : (ld.genre || []).map((nama) => ({
          nama,
          slug: nama.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        })),
    totalChapter: chapters.length,
    chapters,
    url,
  };
}

function pisahChapter(a: string, b?: string): { source: string; slug: string } {
  if (b) return { source: a, slug: b.replace(/^\/+|\/+$/g, '') };
  const m = String(a).match(/\/chapter\/([^/]+)\/(.+?)(?:[?#]|$)/);
  if (m) return { source: m[1], slug: decodeURIComponent(m[2]) };
  return { source: 'komikcast', slug: String(a).replace(/^\/+|\/+$/g, '') };
}

interface RawChapterResponse {
  success?: boolean;
  error?: string;
  locked?: boolean;
  currentChapter?: string;
  title?: string;
  mangaId?: string;
  images?: Array<string | { url?: string; src?: string }>;
  prev?: string | null;
  next?: string | null;
}

export async function chapter(a: string, b?: string, admin = false): Promise<ChapterData> {
  const { source, slug } = pisahChapter(a, b);
  let url: string;

  // Link chapter langsung tidak boleh melewati blacklist.
  if (!admin && !['shinigami', 'hatsu', 'siikomik'].includes(source)) {
    const induk = source === 'project' ? slug.split('/').slice(0, -1).join('/') : slug.split('/')[0];
    if (induk && diblokir(source, induk)) throw new TidakTersedia(`chapter tidak ditemukan: ${slug}`);
  }

  if (source === 'shinigami') return shini.chapter(slug, admin);

  if (source === 'hatsu') {
    const bagian = slug.split('/').filter(Boolean);
    if (bagian.length !== 2) throw new Error(`chapter tidak ditemukan: ${slug}`);
    return hatsu.chapter(bagian[0], bagian[1], admin);
  }

  if (source === 'siikomik') {
    const bagian = slug.split('/').filter(Boolean);
    if (bagian.length !== 2) throw new Error(`chapter tidak ditemukan: ${slug}`);
    return sii.chapter(bagian[0], bagian[1], admin);
  }

  if (source === 'komikcast') {
    const bagian = slug.split('/').filter(Boolean);
    if (bagian.length !== 2) throw new Error(`chapter tidak ditemukan: ${slug}`);
    return kc.chapter(bagian[0], bagian[1], admin);
  }

  if (source === 'mangadex') {
    const bagian = slug.split('/').filter(Boolean);
    if (bagian.length !== 2) throw new Error(`chapter tidak ditemukan: ${slug}`);
    return md.chapter(bagian[0], bagian[1], admin);
  }

  if (source === 'kiryuu') throw new Error(`chapter tidak ditemukan: ${slug}`);

  if (source === 'mgkomik') {
    const bagian = slug.split('/').filter(Boolean);
    if (bagian.length !== 2) throw new Error(`chapter tidak ditemukan: ${slug}`);
    const aman = bagian.map(slugAman).join('/');
    return mg.parseChapter(await htmlMg(`/komik/${aman}/`, 600), aman);
  }

  if (source === 'project') {
    const bagian = slug.split('/').filter(Boolean);
    const ch = bagian.pop() || '';
    url = `${BASE}/api/project/chapter/${encodeURIComponent(
      bagian.join('/')
    )}/${encodeURIComponent(ch)}`;
  } else {
    url = `${API}/${source}/chapter/${slug
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`;
  }

  const j = await ambilJson<RawChapterResponse>(url, 600);
  if (j.success === false) throw new Error(j.error || 'chapter gagal diambil');

  const gambar = (j.images || [])
    .map((x) => (typeof x === 'string' ? x : x.url || x.src || ''))
    .filter(Boolean);

  if (j.locked && !gambar.length) {
    throw new Error('chapter ini terkunci premium, tidak diambil');
  }

  const nav = (s?: string | null): ChapterNav | null => {
    if (!s) return null;
    const path = s.includes('/')
      ? s
      : source === 'josei' && j.mangaId
        ? `${j.mangaId}/${s}`
        : s;
    return { slug: path, url: `${BASE}/chapter/${source}/${path}` };
  };

  return {
    judul: decode(j.currentChapter || j.title || ''),
    slug,
    source,
    komik: j.mangaId || slug.split('/')[0],
    totalGambar: gambar.length,
    gambar,
    prev: nav(j.prev),
    next: nav(j.next),
    url: `${BASE}/chapter/${source}/${slug}`,
  };
}

export async function genreList(source = 'komikcast'): Promise<GenreItem[]> {
  if (source === SEMUA) return genreList('komikcast');
  if (source === 'mgkomik') return mg.parseGenres(await htmlMg('/search/', 3600));
  if (source === 'shinigami') return shini.genreList();
  if (source === 'hatsu') return hatsu.genreList();
  if (source === 'siikomik') return sii.genreList();
  if (source === 'komikcast') return kc.genreList();
  if (source === 'mangadex') return md.genreList();
  const html = await ambilHtml(
    `${BASE}/genre?source=${encodeURIComponent(source)}`,
    3600
  );
  const hasil: GenreItem[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(
    /<a[^>]+href="\/genre\/([^"?]+)\?source=([^"&]+)"[^>]*>([\s\S]*?)<\/a>/g
  )) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    if (DEWASA.test(teks(m[3]).join(' '))) continue;
    hasil.push({
      nama: teks(m[3]).join(' '),
      slug: m[1],
      source,
      url: `${BASE}/genre/${m[1]}?source=${source}`,
    });
  }
  return hasil;
}

export async function genre(
  slug: string,
  opsi: { source?: string; page?: number; limit?: number } = {}
): Promise<GenreComicsResponse> {
  const { source = 'komikcast', page = 1, limit = 24 } = opsi;
  const d = await cached(`v5:genre:${source}:${slug}:${page}:${limit}`, 5 * MENIT_MS, () => genreLangsung(slug, opsi), (d) => d.hasil.length > 0 && tuntas(d.hasil));
  return { ...d, hasil: saringBlacklist(d.hasil) };
}

async function genreLangsung(
  slug: string,
  opsi: { source?: string; page?: number; limit?: number }
): Promise<GenreComicsResponse> {
  const r = await genreMentah(slug, opsi);
  return { ...r, hasil: await saring(r.hasil, r.hasil.length) };
}

async function genreMentah(
  slug: string,
  {
    source = 'komikcast',
    page = 1,
    limit = 24,
  }: { source?: string; page?: number; limit?: number } = {}
): Promise<GenreComicsResponse> {
  if (DEWASA.test(slug)) return { genre: slug, source, page, hasil: [], nextPage: null };
  if (source === SEMUA) {
    const per = await Promise.allSettled(
      SOURCES.filter((s) => s !== 'project').map((s) => genreMentah(slug, { source: s, page, limit: 60 }))
    );
    const ok = per.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    if (!ok.length) throw new Error('semua server gagal memuat genre ini');
    // Tidak dipotong `limit`: yang terbuang tidak akan muncul lagi di halaman berikutnya.
    return {
      genre: slug,
      source,
      page,
      hasil: await pilihTerbaik(interleave(ok.map((r) => r.hasil))),
      nextPage: ok.some((r) => r.nextPage !== null) ? page + 1 : null,
    };
  }
  if (source === 'komikcast') {
    const r = await kc.genre(slug, page);
    return { genre: slug, source, page, hasil: r.hasil, nextPage: r.hasMore ? page + 1 : null };
  }
  if (source === 'mangadex') {
    const r = await md.genre(slug, page);
    return { genre: slug, source, page, hasil: r.hasil, nextPage: r.hasMore ? page + 1 : null };
  }
  if (source === 'siikomik') {
    const r = await sii.genre(slug, page, limit);
    return { genre: slug, source, page, hasil: r.hasil, nextPage: r.hasMore ? page + 1 : null };
  }
  if (source === 'hatsu') {
    const r = await hatsu.genre(slug, page, limit);
    return { genre: slug, source, page, hasil: r.hasil, nextPage: r.hasMore ? page + 1 : null };
  }
  if (source === 'shinigami') {
    const r = await shini.genre(slug, page, limit);
    return { genre: slug, source, page, hasil: r.hasil, nextPage: r.hasMore ? page + 1 : null };
  }
  if (source === 'mgkomik') {
    const html = await htmlMg(`/genre/${slugAman(slug)}/${page > 1 ? `?page=${page}` : ''}`, 300);
    return {
      genre: slug,
      source,
      page,
      hasil: mg.parseCards(html),
      nextPage: mg.hasNextPage(html, page) ? page + 1 : null,
    };
  }
  const html = await ambilHtml(
    `${BASE}/genre/${encodeURIComponent(slug)}?source=${encodeURIComponent(
      source
    )}&page=${page}`,
    300
  );
  const hasil = parseKartu(html);
  return {
    genre: slug,
    source,
    page,
    hasil: hasil.slice(0, limit),
    nextPage: hasil.length >= 24 ? page + 1 : null,
  };
}

export async function pustaka(
  opsi: { source?: string; tipe?: string; page?: number; limit?: number } = {}
): Promise<PustakaResponse> {
  const { source = 'komikcast', tipe = '', page = 1, limit = 30 } = opsi;
  const d = await cached(`v5:pustaka:${source}:${tipe}:${page}:${limit}`, 5 * MENIT_MS, () => pustakaLangsung(opsi), (d) => d.hasil.length > 0 && tuntas(d.hasil));
  return { ...d, hasil: saringBlacklist(d.hasil) };
}

async function pustakaLangsung(
  opsi: { source?: string; tipe?: string; page?: number; limit?: number }
): Promise<PustakaResponse> {
  const r = await pustakaMentah(opsi);
  return { ...r, hasil: await saring(r.hasil, r.hasil.length) };
}

async function pustakaMentah({
  admin = false,
  source = 'komikcast',
  tipe = '',
  page = 1,
  limit = 30,
}: {
  source?: string;
  tipe?: string;
  page?: number;
  limit?: number;
  admin?: boolean;
} = {}): Promise<PustakaResponse> {
  if (source === 'project') {
    throw new Error('pustaka project tidak ada, pakai genre/search');
  }
  if (source === SEMUA) {
    const per = await Promise.allSettled(
      SOURCES.filter((s) => s !== 'project').map((s) => pustakaMentah({ source: s, tipe, page, limit: 60 }))
    );
    const ok = per.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    if (!ok.length) throw new Error('semua server gagal memuat daftar komik');
    return {
      source,
      tipe: tipe || 'semua',
      page,
      hasil: await pilihTerbaik(interleave(ok.map((r) => r.hasil))),
      hasMore: ok.some((r) => r.hasMore),
    };
  }
  if (source === 'komikcast') {
    const r = await kc.pustaka(tipe, page);
    return { source, tipe: tipe || 'semua', page, hasil: r.hasil, hasMore: r.hasMore };
  }
  if (source === 'mangadex') {
    const r = await md.pustaka(tipe, page);
    return { source, tipe: tipe || 'semua', page, hasil: r.hasil, hasMore: r.hasMore };
  }
  if (source === 'siikomik') {
    const r = await sii.pustaka(tipe, page, admin);
    return { source, tipe: tipe || 'semua', page, hasil: r.hasil, hasMore: r.hasMore };
  }
  if (source === 'hatsu') {
    const r = await hatsu.pustaka(tipe, page);
    return { source, tipe: tipe || 'semua', page, hasil: r.hasil, hasMore: r.hasMore };
  }
  if (source === 'shinigami') {
    const r = await shini.pustaka(tipe, page, limit);
    return { source, tipe: tipe || 'semua', page, hasil: r.hasil, hasMore: r.hasMore };
  }
  if (source === 'mgkomik') {
    const params = new URLSearchParams();
    if (tipe) params.append('types[]', tipe.toLowerCase());
    if (page > 1) params.set('page', String(page));
    const qs = params.toString();
    const html = await htmlMg(`/search/${qs ? `?${qs}` : ''}`, 300);
    return {
      source,
      tipe: tipe || 'semua',
      page,
      hasil: mg.parseCards(html),
      hasMore: mg.hasNextPage(html, page),
    };
  }
  const q = new URLSearchParams({ page: String(page) });
  if (tipe) q.set('tipe', tipe.toLowerCase());

  const j = await ambilJson<{ data?: RawSearchItem[]; hasMore?: boolean }>(
    `${API}/${source}/pustaka-filter?${q}`,
    300
  );
  const hasil = (j.data || []).map((x) => {
    const item = normalItem(x, source);
    if (!item.update && x.info && WAKTU.test(decode(x.info))) item.update = decode(x.info);
    if (!item.tipe && tipe) {
      item.tipe = tipe[0].toUpperCase() + tipe.slice(1).toLowerCase();
    }
    return item;
  });

  return {
    source,
    tipe: tipe || 'semua',
    page,
    hasil: hasil.slice(0, limit),
    hasMore: j.hasMore ?? hasil.length > 0,
  };
}

// ---- Server Blacklist (super admin). Tanpa cache, hanya dipanggil dari /api/admin/blacklist. ----

export async function adminDaftar(source: string, page: number) {
  const daftar = source === 'semua' ? SOURCES.filter((s) => s !== 'project') : [source].filter(isValidSource);
  const per = await Promise.allSettled(daftar.map((s) => pustakaMentah({ source: s, page, limit: 60, admin: true })));
  const ok = per.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const semua = await Promise.all(
    interleave(ok.map((r) => r.hasil)).map(async (x) =>
      (await bacaVonis(`${x.source}/${x.slug}`)) ? { ...x, dewasa: true } : x
    )
  );
  return {
    hasil: semua
      .filter((x) => !dibuang(x.judul) && (x.dewasa || /(18|21)\+/.test(x.judul) || diblokir(x.source, x.slug, x.judul)))
      .map((x) => ({ ...x, cover: '', sinopsis: '' })),
    hasMore: ok.some((r) => r.hasMore),
    gagal: daftar.filter((_, i) => per[i].status === 'rejected'),
  };
}

/** Judul loli/shota tetap ditolak, juga untuk admin. */
export async function adminDetail(source: string, slug: string): Promise<ComicDetail> {
  const d = await detailMentah(source, slug, true);
  if (dibuang(d.judul, ...d.genres.map((g) => g.nama))) throw new TidakTersedia(`komik tidak ditemukan: ${slug}`);
  return { ...d, cover: '' };
}

export async function adminChapter(source: string, slug: string): Promise<ChapterData> {
  const data = await chapter(source, slug, true);
  await adminDetail(source, data.komik || slug.split('/')[0]);
  return data;
}

// ---- Cek output (super admin). Tanpa cache, hanya dipanggil dari /api/admin/cek. ----

export async function cekSumber(jenis: 'komik' | 'chapter', source: string, slug: string) {
  const mentah: Rekaman[] = [];
  try {
    const hasil = await denganRekaman(mentah, async () => {
      if (jenis === 'komik') return detailLangsung(source, slug);
      const data = await chapter(source, slug);
      // Reader ikut keputusan halaman detail, jadi filternya juga berlaku di sini.
      await detailLangsung(source, data.komik || slug.split('/')[0]);
      return data;
    });
    return { hasil, error: '', mentah };
  } catch (e) {
    // Judul yang diblokir: isi mentahnya juga tidak dikirim.
    if (e instanceof TidakTersedia) return { hasil: null, error: 'Komik diblokir filter', mentah: [] };
    return { hasil: null, error: e instanceof Error ? e.message : 'Gagal memuat', mentah };
  }
}
