// Blacklist komik 18+: masuk server "Blacklist" yang digembok, jadi tidak ikut dikirim ke daftar publik.
import type { ComicCardItem } from '@/types/comic';
import { titleKey } from '@/lib/dedupe';

/**
 * Blacklist manual. Isi dengan "server/slug" (contoh: 'siikomik/the-emperors-night')
 * atau judul komiknya. Judul berlaku di semua server.
 */
export const BLACKLIST_MANUAL: string[] = [];

/** Seksualisasi anak: tidak ditampilkan sama sekali, juga tidak sebagai kartu blur. */
const DIBUANG = /loli|shota/i;
export const dibuang = (...teks: Array<string | undefined>): boolean => teks.some((t) => DIBUANG.test(t || ''));

/** Dilempar detail/reader untuk judul yang diblokir. Pesannya tetap "tidak ditemukan" supaya API dan cache lama jalan. */
export class TidakTersedia extends Error {}

const manual = new Set(BLACKLIST_MANUAL.flatMap((x) => (x.includes('/') ? [x] : [titleKey(x)])));
/** Judul yang ketahuan 18+ saat detailnya dibuka. Hidup selama instance server hidup. */
const temuan = new Set<string>();

export function catat(kunci: string): void {
  if (temuan.size > 5000) temuan.clear();
  temuan.add(kunci);
}

export const diblokir = (source: string, slug: string, judul = ''): boolean => {
  const kunci = `${source}/${slug}`;
  const t = titleKey(judul);
  return manual.has(kunci) || temuan.has(kunci) || Boolean(t && (manual.has(t) || temuan.has(`judul:${t}`)));
};

/** Buang yang masuk blacklist dari daftar publik. Cukup dari data daftar, tanpa membuka detail. */
export function saringBlacklist(items: ComicCardItem[]): ComicCardItem[] {
  return items.filter(
    (x) => !x.dewasa && !dibuang(x.judul) && !/(18|21)\+/.test(x.judul) && !diblokir(x.source, x.slug, x.judul)
  );
}
