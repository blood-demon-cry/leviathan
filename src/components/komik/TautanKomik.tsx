'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ComicCardItem } from '@/types/comic';
import { useDiblokir } from '@/lib/blacklistClient';
import { CoverImage } from '@/components/komik/CoverImage';
import { useCekSusulan } from '@/lib/cekSusulan';

/** Kartu komik: tautan biasa, atau pemberitahuan "tidak tersedia" kalau diblokir. */
export function TautanKomik({ comic, className, children }: { comic: ComicCardItem; className: string; children: ReactNode }) {
  const blokir = useDiblokir(comic);
  const susulan = useCekSusulan(comic);
  const [buka, setBuka] = useState(false);

  useEffect(() => {
    if (!buka) return;
    const t = setTimeout(() => setBuka(false), 3000);
    return () => clearTimeout(t);
  }, [buka]);

  // Ternyata diblokir: kartunya hilang dari daftar.
  if (susulan === 'tolak') return null;

  if (!blokir) {
    const href = `/komik/${encodeURIComponent(comic.source)}/${encodeURIComponent(comic.slug)}`;
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setBuka(true)} className={`${className} w-full text-left`}>
        {children}
      </button>
      {buka &&
        createPortal(
          <div
            role="alert"
            onClick={() => setBuka(false)}
            className="fixed inset-x-4 bottom-28 z-[100] mx-auto max-w-sm rounded-2xl border border-primary/50 bg-surface-elevated px-4 py-3 text-center shadow-2xl"
          >
            <p className="text-sm font-semibold text-text">Komik tidak tersedia</p>
            <p className="mt-0.5 text-xs text-muted">Judul 18+ ini tidak bisa dibuka di Leviathan.</p>
          </div>,
          document.body
        )}
    </>
  );
}

/** Sampul kartu. Yang diblokir diganti gambar buram bertuliskan 18+. */
export function SampulKomik({ comic, className }: { comic: ComicCardItem; className?: string }) {
  const blokir = useDiblokir(comic);
  const susulan = useCekSusulan(comic);
  // Belum dicek: buram polos. Jangan pakai CoverImage, dia mencari cover di server lain.
  const lolos = susulan && susulan !== 'tolak' ? susulan : null;
  if (!blokir && (!comic.belum || lolos)) return <CoverImage src={lolos ? lolos.cover : comic.cover} judul={comic.judul} className={className} />;
  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        aria-hidden
        className="absolute inset-0 scale-125 blur-xl"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, #6b4a4a, transparent 55%), radial-gradient(circle at 75% 60%, #4a3f5e, transparent 55%), radial-gradient(circle at 35% 80%, #7a2f38, transparent 50%), #2a2430',
        }}
      />
      <span className="absolute inset-0 flex items-center justify-center text-xl font-black text-rose-300 drop-shadow-lg">
        {blokir ? '18+' : ''}
      </span>
    </div>
  );
}
