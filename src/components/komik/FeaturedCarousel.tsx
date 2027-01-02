'use client';

import { waktuKartu } from '@/lib/komikstation';
import { getPrefs } from '@/lib/prefs';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ComicCardItem } from '@/types/comic';
import { getProxiedImageUrl } from '@/lib/image';

interface FeaturedCarouselProps {
  items: ComicCardItem[];
}

export function FeaturedCarousel({ items }: FeaturedCarouselProps) {
  const slides = items.filter((x) => !x.dewasa && !x.belum).slice(0, 6);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1 || !getPrefs().autoSlide) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;

  const current = slides[index];
  const href = `/komik/${encodeURIComponent(current.source)}/${encodeURIComponent(
    current.slug
  )}`;

  const prev = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const next = () => setIndex((i) => (i + 1) % slides.length);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="relative flex min-h-[280px] w-full items-end overflow-hidden sm:min-h-[300px]">
        <img
          src={getProxiedImageUrl(current.cover)}
          alt={current.judul}
          className="absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-45 blur-[2px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/75 to-bg/25" />

        <div className="relative z-10 flex w-full items-end gap-3.5 p-4 sm:gap-5 sm:p-6">
          <Link
            href={href}
            className="fx-ambient h-36 w-24 shrink-0 overflow-hidden rounded-xl border border-primary/40 bg-surface-elevated shadow-lg sm:h-44 sm:w-32"
          >
            {current.cover ? (
              <img
                src={getProxiedImageUrl(current.cover)}
                alt={current.judul}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[0.625rem] text-muted">
                No Cover
              </div>
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/20 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-primary-light">
                <Sparkles className="h-3 w-3" />
                Sorotan
              </span>
              {current.tipe && (
                <span className="rounded-full border border-border bg-surface-elevated/90 px-2.5 py-0.5 text-[0.6875rem] font-medium text-muted">
                  {current.tipe}
                </span>
              )}
            </div>

            <h1 className="line-clamp-3 text-base font-bold leading-snug text-text sm:line-clamp-2 sm:text-2xl">
              {current.judul}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {current.chapterTerbaru && <span>{current.chapterTerbaru}</span>}
              {waktuKartu(current) && <span>• {waktuKartu(current)}</span>}
            </div>

            <div className="mt-3.5">
              <Link
                href={href}
                className="inline-flex items-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgb(var(--primary)/0.45)] transition hover:bg-primary-dark sm:text-sm"
              >
                Baca Sekarang
              </Link>
            </div>
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <div className="flex items-center justify-between border-t border-border/60 bg-bg/70 px-3 py-2">
          <button
            type="button"
            onClick={prev}
            aria-label="Slide sebelumnya"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-text transition hover:border-primary/50 hover:text-primary-light"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-1.5">
            {slides.map((s, i) => (
              <button
                key={`${s.source}-${s.slug}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-6 bg-primary' : 'w-1.5 bg-border hover:bg-muted'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={next}
            aria-label="Slide berikutnya"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-text transition hover:border-primary/50 hover:text-primary-light"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}