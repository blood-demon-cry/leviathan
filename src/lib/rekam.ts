// Khusus server: mencatat respons asli dari sumber selama halaman /cek dijalankan.
import { AsyncLocalStorage } from 'node:async_hooks';

export interface Rekaman {
  url: string;
  status: number;
  tipe: string;
  ukuran: number;
  isi: string;
}

const MAKS_REKAMAN = 10;
const MAKS_KARAKTER = 300_000;

const simpanan = new AsyncLocalStorage<Rekaman[]>();

/** Saat direkam, data diambil segar. Di luar itu pakai cache seperti biasa. */
export const opsiCache = (revalidate: number): RequestInit =>
  simpanan.getStore() ? { cache: 'no-store' } : { next: { revalidate } };

export async function rekam(url: string, res: Response): Promise<void> {
  const daftar = simpanan.getStore();
  if (!daftar || daftar.length >= MAKS_REKAMAN) return;
  const isi = await res.clone().text().catch(() => '');
  daftar.push({
    url,
    status: res.status,
    tipe: res.headers.get('content-type') || '',
    ukuran: isi.length,
    isi: isi.slice(0, MAKS_KARAKTER),
  });
}

export const denganRekaman = <T>(daftar: Rekaman[], kerja: () => Promise<T>): Promise<T> =>
  simpanan.run(daftar, kerja);
