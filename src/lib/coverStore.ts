// Cover disimpan di Supabase Storage supaya cukup diambil dari sumber sekali. Hanya di server.
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'covers';
const UMUR_MS = 7 * 24 * 60 * 60 * 1000;
export const MAKS_COVER = 1024 * 1024;

function bucket() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET);
}

const nama = (url: string) => createHash('sha256').update(url).digest('hex');

/** `basi` = sudah lewat 7 hari, perlu diambil ulang dari sumber. */
export async function ambilCover(url: string): Promise<{ data: Blob; basi: boolean } | null> {
  try {
    const b = bucket();
    if (!b) return null;
    const file = nama(url);
    const [unduh, daftar] = await Promise.all([b.download(file), b.list('', { search: file, limit: 1 })]);
    if (!unduh.data) return null;
    const waktu = Date.parse(daftar.data?.[0]?.updated_at || '');
    // waktu tidak terbaca: anggap basi, data lama tetap jadi cadangan
    return { data: unduh.data, basi: !(Date.now() - waktu < UMUR_MS) };
  } catch {
    return null;
  }
}

export async function simpanCover(url: string, isi: ArrayBuffer, contentType: string): Promise<void> {
  if (isi.byteLength === 0 || isi.byteLength > MAKS_COVER) return;
  try {
    await bucket()?.upload(nama(url), isi, { contentType, upsert: true });
  } catch {
    // gagal simpan tidak boleh menggagalkan gambar
  }
}
