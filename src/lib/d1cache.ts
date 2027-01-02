// Cache bersama di D1 lewat Worker sendiri (cloudflare/cache-worker.js). Hanya di server.
import { after } from 'next/server';

async function hapus(key: string): Promise<void> {
  const t = tujuan(key);
  if (!t) return;
  await fetch(t.url, { method: 'DELETE', headers: t.headers, signal: AbortSignal.timeout(3000) }).catch(() => {});
}

/** Lewat umur ini data lama tidak dipakai lagi, kecuali sumbernya sedang gagal. */
const BASI_MAKS_MS = 60 * 60 * 1000;

const sedang = new Map<string, Promise<unknown>>();

function tujuan(key: string) {
  const base = process.env.D1_CACHE_URL?.trim().replace(/\/+$/, '');
  const secret = process.env.D1_CACHE_SECRET?.trim();
  return base && secret ? { url: `${base}/?k=${encodeURIComponent(key)}`, headers: { 'x-cache-key': secret } } : null;
}

export { baca as bacaCache, simpan as simpanCache };

async function baca<T>(key: string): Promise<{ data: T; at: number } | null> {
  const t = tujuan(key);
  if (!t) return null;
  try {
    const r = await fetch(t.url, { headers: t.headers, signal: AbortSignal.timeout(2000), next: { revalidate: 30 } });
    return r.ok ? ((await r.json()) as { data: T; at: number }) : null;
  } catch {
    return null;
  }
}

async function simpan(key: string, data: unknown): Promise<void> {
  const t = tujuan(key);
  if (!t) return;
  try {
    const r = await fetch(t.url, { method: 'PUT', headers: t.headers, body: JSON.stringify(data), signal: AbortSignal.timeout(3000) });
    if (!r.ok) console.warn(`cache D1 gagal disimpan: HTTP ${r.status}`);
  } catch (e) {
    console.warn('cache D1 gagal disimpan:', e instanceof Error ? e.message : e);
  }
}

/** Jalankan setelah respons terkirim kalau bisa. */
function belakangan(kerja: () => Promise<unknown>): void {
  const aman = () => kerja().catch((e) => console.warn('pembaruan cache gagal:', e instanceof Error ? e.message : e));
  try {
    after(aman);
  } catch {
    void aman(); // di luar konteks request
  }
}

/**
 * Data segar langsung dipakai. Data agak lama (di bawah `basiMs`, bawaan 1 jam) juga langsung
 * dipakai, lalu diperbarui di belakang. Selain itu ambil dari sumber. Tanpa konfigurasi D1, langsung ke sumber.
 */
export async function cached<T>(key: string, segarMs: number, ambil: () => Promise<T>, layak: (data: T) => boolean,
  basiMs = BASI_MAKS_MS
): Promise<T> {
  if (!tujuan(key)) return ambil();

  const perbarui = (): Promise<T> => {
    let janji = sedang.get(key) as Promise<T> | undefined;
    if (!janji) {
      janji = ambil()
        .then(async (data) => {
          if (layak(data)) await simpan(key, data);
          return data;
        })
        .catch(async (e) => {
          // Judul yang sudah dihapus atau ditolak ikut dibuang dari cache.
          if (e instanceof Error && /tidak ditemukan/.test(e.message)) await hapus(key);
          throw e;
        })
        .finally(() => sedang.delete(key));
      sedang.set(key, janji);
    }
    return janji;
  };

  const lama = await baca<T>(key);
  if (lama) {
    const umur = Date.now() - lama.at;
    if (umur < segarMs) return lama.data;
    if (umur < basiMs) {
      belakangan(perbarui);
      return lama.data;
    }
  }
  try {
    return await perbarui();
  } catch (e) {
    // Judul yang sudah tidak ada atau ditolak tidak boleh hidup lagi dari cache.
    if (lama && !(e instanceof Error && /tidak ditemukan/.test(e.message))) return lama.data;
    throw e;
  }
}
