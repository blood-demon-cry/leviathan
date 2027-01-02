// Unduhan chapter untuk dibaca tanpa internet. Gambar dan data disimpan di Cache Storage HP pengguna.
import type { ChapterData } from '@/types/comic';
import { getProxiedImageUrl } from './image';
import { buildChapterHref } from './utils';

export const CACHE_UNDUHAN = 'lv-unduhan';
const CACHE_HALAMAN = 'lv-halaman';
const KEY = 'leviathan_offline';

export interface Unduhan {
  href: string;
  source: string;
  comicSlug: string;
  comicTitle: string;
  comicCover: string;
  comicType?: string;
  chapterSlug: string;
  chapterTitle: string;
  ukuran: number; // byte
  waktu: number;
}

export type InfoKomik = Pick<Unduhan, 'source' | 'comicSlug' | 'comicTitle' | 'comicCover' | 'comicType'>;

const kunciData = (href: string) => `/unduhan-data?c=${encodeURIComponent(href)}`;

export function daftarUnduhan(): Unduhan[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

const simpanDaftar = (list: Unduhan[]) => localStorage.setItem(KEY, JSON.stringify(list));

export async function dataUnduhan(href: string): Promise<ChapterData | null> {
  const res = await (await caches.open(CACHE_UNDUHAN)).match(kunciData(href));
  return res ? res.json() : null;
}

// Simpan halaman "Unduhan" beserta file JS/CSS-nya, supaya bisa dibuka saat offline
export async function siapkanHalaman() {
  if (!('serviceWorker' in navigator)) throw new Error('Browser ini tidak mendukung baca offline');
  await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const cache = await caches.open(CACHE_HALAMAN);
  const aset = new Set<string>(['/icons/logo.png']);
  for (const halaman of ['/unduhan', '/unduhan/baca']) {
    const res = await fetch(halaman, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Gagal menyiapkan halaman offline');
    await cache.put(halaman, res.clone());
    (await res.text()).match(/\/_next\/static\/[^"'\\\s)]+/g)?.forEach((a) => aset.add(a));
  }
  for (const a of aset) {
    if (await cache.match(a)) continue;
    const res = await fetch(a);
    if (!res.ok) throw new Error('Gagal menyiapkan halaman offline');
    await cache.put(a, res.clone());
    if (a.endsWith('.css')) (await res.text()).match(/\/_next\/static\/media\/[^"')]+/g)?.forEach((m) => aset.add(m));
  }
}

export async function unduhChapter(komik: InfoKomik, chapterSlug: string, chapterTitle: string, progres: (selesai: number, total: number) => void) {
  await siapkanHalaman();
  navigator.storage?.persist?.().catch(() => {});
  const res = await fetch(`/api/chapter?${new URLSearchParams({ source: komik.source, slug: chapterSlug })}`);
  const data = (await res.json()) as ChapterData;
  if (!res.ok || !data.gambar?.length) throw new Error('Gambar chapter tidak bisa diambil');

  const cache = await caches.open(CACHE_UNDUHAN);
  const urls = data.gambar.map((g) => getProxiedImageUrl(g));
  let ukuran = 0;
  let selesai = 0;
  let urutan = 0;
  let gagal = false;
  const pekerja = async () => {
    while (!gagal && urutan < urls.length) {
      const url = urls[urutan++];
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error();
        const blob = await r.blob();
        await cache.put(url, new Response(blob, { headers: { 'Content-Type': blob.type } }));
        ukuran += blob.size;
        progres(++selesai, urls.length);
      } catch {
        gagal = true;
      }
    }
  };
  await Promise.all([pekerja(), pekerja(), pekerja()]);
  if (gagal) {
    await Promise.all(urls.map((u) => cache.delete(u)));
    throw new Error('Unduhan terputus atau penyimpanan penuh, coba lagi');
  }

  // Cover ikut disimpan; kalau gagal tidak apa-apa
  if (komik.comicCover) await cache.add(getProxiedImageUrl(komik.comicCover)).catch(() => {});

  const href = buildChapterHref(komik.source, chapterSlug);
  await cache.put(kunciData(href), new Response(JSON.stringify(data)));
  simpanDaftar([
    { ...komik, href, chapterSlug, chapterTitle, ukuran, waktu: Date.now() },
    ...daftarUnduhan().filter((u) => u.href !== href),
  ]);
}

export async function hapusUnduhan(href: string) {
  const cache = await caches.open(CACHE_UNDUHAN);
  const data = await dataUnduhan(href);
  await Promise.all((data?.gambar || []).map((g) => cache.delete(getProxiedImageUrl(g))));
  await cache.delete(kunciData(href));
  const dihapus = daftarUnduhan().find((u) => u.href === href);
  const sisa = daftarUnduhan().filter((u) => u.href !== href);
  simpanDaftar(sisa);
  // Cover dibuang kalau tidak ada chapter lain yang memakainya
  if (dihapus?.comicCover && !sisa.some((u) => u.comicCover === dihapus.comicCover))
    await cache.delete(getProxiedImageUrl(dihapus.comicCover));
}

/** Simpan cover yang belum tersimpan (misalnya gagal waktu diunduh). Perlu internet. */
export async function lengkapiCover() {
  const cache = await caches.open(CACHE_UNDUHAN);
  for (const cover of new Set(daftarUnduhan().map((u) => u.comicCover).filter(Boolean))) {
    const url = getProxiedImageUrl(cover);
    if (!(await cache.match(url))) await cache.add(url).catch(() => {});
  }
}
