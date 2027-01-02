'use client';

// Kartu yang belum sempat dicek server disusul dari sini lewat /api/detail.
import { useEffect, useState } from 'react';
import type { ComicCardItem } from '@/types/comic';

/** cover = lolos, tolak = diblokir atau tidak ada, null = masih belum bisa dipastikan. */
export type HasilCek = { cover: string } | 'tolak' | null;

const MAKS_BARENG = 3;
const JEDA_ULANG_MS = [2000, 6000];

const janji = new Map<string, Promise<HasilCek>>();
const antre: Array<() => void> = [];
let berjalan = 0;

async function tanya(source: string, slug: string): Promise<HasilCek> {
  while (berjalan >= MAKS_BARENG) await new Promise<void>((res) => antre.push(res));
  berjalan++;
  try {
    const res = await fetch(`/api/detail?${new URLSearchParams({ source, slug })}`);
    if (res.status === 404) return 'tolak';
    if (!res.ok) return null;
    return { cover: ((await res.json()) as { cover?: string }).cover || '' };
  } catch {
    return null;
  } finally {
    berjalan--;
    antre.shift()?.();
  }
}

async function cek(source: string, slug: string): Promise<HasilCek> {
  let hasil = await tanya(source, slug);
  for (const jeda of JEDA_ULANG_MS) {
    if (hasil) break;
    await new Promise((res) => setTimeout(res, jeda));
    hasil = await tanya(source, slug);
  }
  return hasil;
}

export function useCekSusulan(comic: ComicCardItem): HasilCek {
  const [hasil, setHasil] = useState<{ kunci: string; nilai: HasilCek } | null>(null);
  const kunci = `${comic.source}/${comic.slug}`;

  useEffect(() => {
    if (!comic.belum) return;
    let aktif = true;
    let p = janji.get(kunci);
    if (!p) {
      p = cek(comic.source, comic.slug);
      janji.set(kunci, p);
      // Kalau gagal, boleh dicoba lagi saat kartunya tampil berikutnya.
      void p.then((n) => n || janji.delete(kunci));
    }
    void p.then((nilai) => aktif && setHasil({ kunci, nilai }));
    return () => {
      aktif = false;
    };
  }, [comic.belum, comic.source, comic.slug, kunci]);

  return hasil?.kunci === kunci ? hasil.nilai : null;
}
