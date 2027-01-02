'use client';

// Blacklist di HP pembaca: judul yang pernah ditolak ikut diblur di daftar.
import { useSyncExternalStore } from 'react';

const KUNCI = 'leviathan:blacklist';
const EVENT = 'leviathan:blacklist';

function baca(): string[] {
  try {
    const j = JSON.parse(localStorage.getItem(KUNCI) || '[]');
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

export function simpanBlacklist(kunci: string): void {
  const lama = baca();
  if (lama.includes(kunci)) return;
  try {
    localStorage.setItem(KUNCI, JSON.stringify([...lama, kunci].slice(-1000)));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // penyimpanan penuh atau diblokir
  }
}

function langganan(ubah: () => void) {
  window.addEventListener(EVENT, ubah);
  window.addEventListener('storage', ubah);
  return () => {
    window.removeEventListener(EVENT, ubah);
    window.removeEventListener('storage', ubah);
  };
}

export function useDiblokir(comic: { source: string; slug: string; dewasa?: boolean }): boolean {
  const lokal = useSyncExternalStore(
    langganan,
    () => baca().includes(`${comic.source}/${comic.slug}`),
    () => false
  );
  return Boolean(comic.dewasa) || lokal;
}
