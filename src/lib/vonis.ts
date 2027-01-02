// Hasil cek 18+ per komik, disimpan supaya detailnya tidak dibuka berulang kali.
// Di memori server, dan di D1 kalau D1_CACHE_URL diset (dipakai bersama semua instance).
import { bacaCache, simpanCache } from '@/lib/d1cache';

const memori = new Map<string, { dewasa: boolean; sampai: number }>();
const kunciD1 = (kunci: string) => `v1:vonis:${kunci}`;
/** Judul yang lolos dicek ulang sesekali, siapa tahu tag-nya berubah. */
const umur = (dewasa: boolean) => (dewasa ? 7 * 86_400_000 : 6 * 3_600_000);

function ingat(kunci: string, dewasa: boolean, sampai: number) {
  if (memori.size > 5000) memori.clear();
  memori.set(kunci, { dewasa, sampai });
}

/** undefined = belum pernah dicek. */
export async function bacaVonis(kunci: string): Promise<boolean | undefined> {
  const ada = memori.get(kunci);
  if (ada && ada.sampai > Date.now()) return ada.dewasa;
  const simpanan = await bacaCache<{ dewasa: boolean }>(kunciD1(kunci));
  if (!simpanan) return undefined;
  const sampai = simpanan.at + umur(simpanan.data.dewasa);
  if (sampai <= Date.now()) return undefined;
  ingat(kunci, simpanan.data.dewasa, sampai);
  return simpanan.data.dewasa;
}

export async function simpanVonis(kunci: string, dewasa: boolean): Promise<void> {
  const ada = memori.get(kunci);
  if (ada && ada.dewasa === dewasa && ada.sampai > Date.now()) return;
  ingat(kunci, dewasa, Date.now() + umur(dewasa));
  await simpanCache(kunciD1(kunci), { dewasa });
}
