// Daftar KomikStation cuma memberi tanggal ("Januari 1, 2027"). Jamnya ada di halaman komik aslinya.
import type { ComicCardItem } from '@/types/comic';
import { formatRelativeTime } from '@/lib/utils';

export const KS_BASE = 'https://komikstation.org';

const BULAN: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7,
  agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};

/** "Januari 1, 2027" → "2027-01-01". Kosong kalau teksnya bukan tanggal. */
export function tanggalIso(teks: string): string {
  const m = teks.trim().match(/^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})$/i);
  const bulan = m && BULAN[m[1].toLowerCase()];
  return m && bulan ? `${m[3]}-${String(bulan).padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
}

/** Waktu "diperbarui" dari halaman komik: <time datetime="2027-01-01T11:15:13+07:00">. */
export function waktuDariHtml(html: string): string {
  const tag = html.match(/<time\b[^>]*>/gi) || [];
  const pilih = tag.find((t) => /dateModified/i.test(t)) || tag[0] || '';
  return pilih.match(/datetime=["'](\d{4}-\d{2}-\d{2}T[^"']+)["']/i)?.[1] || '';
}

/** Teks waktu di kartu: relatif sampai sebulan, setelah itu tanggal. */
export function waktuKartu(comic: ComicCardItem): string {
  const t = (comic.source === 'komikstation' || comic.source === 'mangadex') && comic.waktu ? Date.parse(comic.waktu) : NaN;
  if (Number.isFinite(t)) return formatRelativeTime(t).replace(' mnt ', ' menit ');
  // Cuma ada tanggal: dihitung per hari (WIB)
  const tanggal = tanggalIso(comic.update);
  if (!tanggal) return comic.update;
  const hariIni = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const hari = Math.round((Date.parse(hariIni) - Date.parse(tanggal)) / 86400_000);
  if (hari <= 0) return 'Hari ini';
  if (hari < 7) return `${hari} hari lalu`;
  if (hari < 30) return `${Math.floor(hari / 7)} minggu lalu`;
  return comic.update;
}
