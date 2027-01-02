// Satu judul = satu kartu, lintas sumber. Aman dipakai di server maupun client.
import { COMIC_SOURCES, type ComicCardItem } from '@/types/comic';

/** Kunci judul: huruf kecil, tanpa aksen, tanda baca, dan embel-embel situs. */
export function titleKey(judul: string): string {
  return String(judul || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[([{]\s*(official|indo|sub indo|bahasa indonesia|warna|full colou?r)\s*[)\]}]/g, ' ')
    .replace(/^\s*(baca\s+)?komik\s+/, '')
    .replace(/\s+(bahasa indonesia|sub indo)\s*$/, '')
    .replace(/['’`´]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export function chapterNumber(item: Pick<ComicCardItem, 'chapterTerbaru' | 'jumlahChapter'>): number | null {
  const teks = item.chapterTerbaru || '';
  const m =
    teks.match(/(?:chapter|chap|ch|bab)\.?\s*(\d+(?:[.,]\d+)?)/i) || teks.match(/^\s*(\d+(?:[.,]\d+)?)\s*$/);
  if (m) return Number(m[1].replace(',', '.'));
  return item.jumlahChapter ?? null;
}

const MENIT: Record<string, number> = {
  detik: 1 / 60, menit: 1, mnt: 1, jam: 60, hari: 1440, minggu: 10080, bulan: 43200, bln: 43200, tahun: 525600, thn: 525600,
};

/** Umur rilis chapter terbaru dalam menit, null kalau tidak diketahui. */
export function releaseAge(item: ComicCardItem, now = Date.now()): number | null {
  if (item.waktu) {
    const t = Date.parse(item.waktu);
    if (Number.isFinite(t)) return (now - t) / 60000;
  }
  const m = (item.update || '').toLowerCase().match(/(\d+)\s*(detik|menit|mnt|jam|hari|minggu|bulan|bln|tahun|thn)/);
  return m ? Number(m[1]) * MENIT[m[2]] : null;
}

function prioritas(source: string): number {
  const i = (COMIC_SOURCES as readonly string[]).indexOf(source);
  return i < 0 ? COMIC_SOURCES.length : i;
}

/** true kalau `a` lebih layak tampil: chapter tertinggi, lalu rilis paling dulu, lalu urutan sumber. */
export function isBetter(a: ComicCardItem, b: ComicCardItem): boolean {
  const ca = chapterNumber(a) ?? -1;
  const cb = chapterNumber(b) ?? -1;
  if (ca !== cb) return ca > cb;
  const ua = releaseAge(a);
  const ub = releaseAge(b);
  // Selisih di bawah 1 jam dianggap sama: teks "x jam lalu" tidak lebih presisi dari itu.
  if (ua !== null && ub !== null && Math.abs(ua - ub) >= 60) return ua > ub;
  return prioritas(a.source) < prioritas(b.source);
}

/** Kata yang menandakan judulnya memang beda (lanjutan, spin-off, dan semacamnya). */
const PEMBEDA = /^(\d+|[ivx]+|s\d+|season|part|side|story|gaiden|sequel|spinoff|spin|off|zero|after|remake|new|shin|extra|special|anthology|final|2nd|3rd)$/;

const kataJudul = (judul: string): string[] => judul.split(/\s+/).map(titleKey).filter(Boolean);

/**
 * Judul yang hanya kelebihan satu kata di awal atau akhir ("... Ojisan" dan "... Ojisan to").
 * Dibatasi: minimal 4 kata sama dan nomor chapternya berdekatan, supaya judul lain tidak ikut tergabung.
 */
function hampirSama(a: ComicCardItem, b: ComicCardItem): boolean {
  const [pendek, panjang] = [kataJudul(a.judul), kataJudul(b.judul)].sort((x, y) => x.length - y.length);
  if (pendek.length < 4 || panjang.length !== pendek.length + 1) return false;
  const diAkhir = pendek.every((k, i) => k === panjang[i]);
  const diAwal = pendek.every((k, i) => k === panjang[i + 1]);
  if (!diAkhir && !diAwal) return false;
  if (PEMBEDA.test(diAkhir ? panjang[panjang.length - 1] : panjang[0])) return false;
  const ca = chapterNumber(a);
  const cb = chapterNumber(b);
  return ca !== null && cb !== null && Math.abs(ca - cb) <= 1;
}

/** Buang judul kembar. Posisi mengikuti kemunculan pertama, isinya versi terbaik. */
export function dedupeComics(items: ComicCardItem[]): ComicCardItem[] {
  const map = new Map<string, ComicCardItem>();
  for (const item of items) {
    let key = titleKey(item.judul) || `${item.source}/${item.slug}`;
    if (!map.has(key)) key = [...map].find(([, x]) => hampirSama(x, item))?.[0] ?? key;
    const lama = map.get(key);
    const menang = !lama || isBetter(item, lama) ? item : lama;
    // Tipe yang kosong dipinjam dari kembarannya di server lain.
    const tipe = menang.tipe || item.tipe || lama?.tipe || '';
    // Kalau salah satu kembarannya 18+, kartu gabungannya ikut diblokir.
    if (item.dewasa || lama?.dewasa) map.set(key, { ...menang, tipe, dewasa: true, cover: '', sinopsis: '' });
    else map.set(key, tipe === menang.tipe ? menang : { ...menang, tipe });
  }
  return [...map.values()];
}

/** Selang-seling beberapa daftar supaya tiap sumber kebagian tempat. */
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) {
    for (const l of lists) if (i < l.length) out.push(l[i]);
  }
  return out;
}

/**
 * Pisahkan Project dari Update Terbaru tanpa judul dobel. Judul yang ada di dua daftar
 * hanya tampil di Project, kecuali Update punya chapter lebih tinggi, versi itu yang dipakai.
 */
export function pisahProject(project: ComicCardItem[], update: ComicCardItem[]) {
  const daftarProject = dedupeComics(project);
  const kunci = new Set(daftarProject.map((x) => titleKey(x.judul)).filter(Boolean));
  return {
    project: daftarProject.map((p) => {
      const key = titleKey(p.judul);
      const kembar = key ? update.filter((u) => titleKey(u.judul) === key) : [];
      const terbaik = dedupeComics([p, ...kembar])[0];
      // Chapter setara: kartu Project dipertahankan, tidak digeser urutan sumber.
      return (chapterNumber(terbaik) ?? -1) > (chapterNumber(p) ?? -1) ? terbaik : { ...p, tipe: terbaik.tipe, ...(terbaik.dewasa ? { dewasa: true, cover: '', sinopsis: '' } : {}) };
    }),
    update: dedupeComics(update).filter((x) => !kunci.has(titleKey(x.judul))),
  };
}
