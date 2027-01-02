'use client';

import { useEffect, useState } from 'react';
import type { Lagu } from './room';

// "Lagu saya" dipakai bersama oleh pemutar musik dan Room Music (tersimpan di HP ini).
const KUNCI = 'leviathan-lagu-saya';
const KUNCI_LAMA = 'leviathan-musik'; // dulu ikut disimpan di data pemutar
const BERUBAH = 'lagu-saya';

function baca(): Lagu[] {
  try {
    const baru = localStorage.getItem(KUNCI);
    if (baru) return JSON.parse(baru);
    const lama: Lagu[] = JSON.parse(localStorage.getItem(KUNCI_LAMA) || '{}').simpan || [];
    localStorage.setItem(KUNCI, JSON.stringify(lama));
    return lama;
  } catch {
    return [];
  }
}

export function useLaguSaya() {
  const [simpan, setSimpan] = useState<Lagu[]>([]);

  useEffect(() => {
    const muat = () => setSimpan(baca());
    muat();
    window.addEventListener(BERUBAH, muat);
    window.addEventListener('storage', muat); // tab lain
    return () => {
      window.removeEventListener(BERUBAH, muat);
      window.removeEventListener('storage', muat);
    };
  }, []);

  const tersimpan = (l: Lagu) => simpan.some((x) => x.videoId === l.videoId);

  function toggleSimpan(l: Lagu) {
    const lama = baca();
    const baru = lama.some((x) => x.videoId === l.videoId) ? lama.filter((x) => x.videoId !== l.videoId) : [...lama, l];
    try { localStorage.setItem(KUNCI, JSON.stringify(baru)); } catch {}
    setSimpan(baru);
    window.dispatchEvent(new Event(BERUBAH));
  }

  return { simpan, tersimpan, toggleSimpan };
}
