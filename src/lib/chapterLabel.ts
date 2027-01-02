// Membaca nomor chapter dari halaman sumber yang formatnya tidak seragam.

const LABEL = /^(?:chapter|chap|ch|bab)\.?\s*(\d+(?:[.,]\d+)?)(?!\d)/i;

/** "Chapter" dan angkanya sering terpisah tag, jadi digabung lagi. */
export function gabungLabel(baris: string[]): string[] {
  const hasil: string[] = [];
  for (let i = 0; i < baris.length; i++) {
    if (/^(chapter|chap|ch|bab)\.?$/i.test(baris[i]) && /^\d/.test(baris[i + 1] || '')) {
      hasil.push(`${baris[i]} ${baris[++i]}`);
    } else {
      hasil.push(baris[i]);
    }
  }
  return hasil;
}

/** Baris pertama yang berupa label chapter, disamakan jadi "Chapter N". */
export function labelChapter(baris: string[]): string {
  for (const x of gabungLabel(baris)) {
    const m = x.match(LABEL);
    if (m) return `Chapter ${m[1].replace(',', '.')}`;
  }
  return '';
}

/** Cadangan dari slug: "judul/chapter-12.5.238261" → "12.5" (angka panjang di ujung adalah ID). */
export function nomorDariSlug(slug: string): string {
  const akhir = (slug.split('/').filter(Boolean).pop() || '').replace(/\.\d{4,}$/, '');
  const m = akhir.match(/^(?:chapter|ch|bab)-?(\d+(?:[.-]\d+)?)/i);
  return m ? m[1].replace('-', '.') : '';
}
