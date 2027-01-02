'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Check, Download, Search } from 'lucide-react';
import type { ChapterSummary } from '@/types/comic';
import { daftarUnduhan, unduhChapter } from '@/lib/offline';
import { getComicHistory, getReadChapters, setChaptersRead } from '@/lib/storage';

interface ChapterListProps {
  source: string;
  comicSlug: string;
  chapters: ChapterSummary[];
  comicTitle: string;
  comicCover: string;
  comicType?: string;
}

export function ChapterList({ source, comicSlug, chapters, comicTitle, comicCover, comicType }: ChapterListProps) {
  const [unduhan, setUnduhan] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const muatUnduhan = () => setUnduhan(daftarUnduhan().filter((u) => u.source === source && u.comicSlug === comicSlug).map((u) => u.chapterSlug));

  // Diunduh satu-satu biar HP dan server tidak berat
  const unduh = async (slugs: string[]) => {
    setSibuk(true);
    const antre = chapters.filter((c) => slugs.includes(c.slug) && !unduhan.includes(c.slug)).reverse();
    let gagal = 0;
    let pesan = '';
    for (const [i, c] of antre.entries()) {
      try {
        await unduhChapter({ source, comicSlug, comicTitle, comicCover, comicType }, c.slug, c.judul,
          (n, total) => setStatus(`Mengunduh ${c.judul} (${i + 1}/${antre.length}): ${n}/${total} gambar`));
        muatUnduhan();
      } catch (e) {
        gagal++;
        pesan = e instanceof Error ? e.message : 'Gagal mengunduh';
      }
    }
    setStatus(gagal ? `${gagal} chapter gagal. ${pesan}` : '');
    setSibuk(false);
  };
  const [query, setQuery] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [lastReadSlug, setLastReadSlug] = useState<string | null>(null);

  const [read, setRead] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const mark = (value: boolean) => {
    setRead(setChaptersRead(source, comicSlug, picked, value));
    setPicked([]);
    setSelecting(false);
  };

  useEffect(() => {
    setRead(getReadChapters(source, comicSlug));
    muatUnduhan();
    const hist = getComicHistory(source, comicSlug);
    if (hist) setLastReadSlug(hist.chapterSlug);
  }, [source, comicSlug]);

  const filtered = useMemo(() => {
    const base = newestFirst ? chapters : [...chapters].reverse();
    if (!query.trim()) return base;
    const q = query.trim().toLowerCase();
    return base.filter(
      (ch) =>
        ch.judul.toLowerCase().includes(q) ||
        ch.chapter.toLowerCase().includes(q)
    );
  }, [chapters, query, newestFirst]);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-text">
          {chapters.length} Chapter
        </h2>
        <button type="button" onClick={() => { setSelecting((v) => !v); setPicked([]); }}
          className="ml-auto rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text">
          {selecting ? 'Batal' : 'Pilih'}
        </button>
        <button
          type="button"
          onClick={() => setNewestFirst((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text transition hover:border-primary/50"
        >
          <ArrowDownUp className="h-3.5 w-3.5 text-primary-light" />
          {newestFirst ? 'Terbaru' : 'Terlama'}
        </button>
      </div>

      {status && <p role="status" className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted">{status}</p>}
      <a href="/unduhan" className="block text-xs font-semibold text-primary-light">Lihat unduhan (baca offline) →</a>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nomor chapter..."
          className="w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-3 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
        />
      </div>

      {selecting && (
        <div className="flex flex-wrap gap-2 text-xs font-semibold text-text">
          <button type="button" disabled={!picked.length || sibuk} onClick={() => { unduh(picked); setPicked([]); setSelecting(false); }} className="rounded-xl bg-primary px-3 py-1.5 text-white disabled:opacity-40">Unduh ({picked.length})</button>
          <button type="button" onClick={() => setPicked(filtered.map((c) => c.slug))} className="rounded-xl border border-border px-3 py-1.5">Semua</button>
          <button type="button" disabled={!picked.length} onClick={() => mark(true)} className="rounded-xl bg-primary px-3 py-1.5 text-white disabled:opacity-40">Tandai dibaca ({picked.length})</button>
          <button type="button" disabled={!picked.length} onClick={() => mark(false)} className="rounded-xl border border-border px-3 py-1.5 disabled:opacity-40">Belum dibaca</button>
        </div>
      )}

      {filtered.length > 0 ? (
        <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
          {filtered.map((ch) => {
            const isLast = lastReadSlug === ch.slug;
            const href = `/chapter/${encodeURIComponent(source)}/${ch.slug
              .split('/')
              .map(encodeURIComponent)
              .join('/')}`;
            return (
              <div key={ch.slug} className="flex items-center gap-2">
              <Link
                href={href}
                onClick={(e) => {
                  if (!selecting) return;
                  e.preventDefault();
                  setPicked((p) => p.includes(ch.slug) ? p.filter((x) => x !== ch.slug) : [...p, ch.slug]);
                }}
                aria-selected={picked.includes(ch.slug)}
                className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition aria-selected:ring-2 aria-selected:ring-primary ${read.includes(ch.slug) && !isLast ? 'opacity-60' : ''} ${
                  isLast
                    ? 'border-primary/60 bg-primary/10'
                    : 'border-border bg-surface hover:border-primary/40'
                }`}
              >
                <div className="min-w-0">
                  <p
                    className={`truncate text-sm font-semibold ${
                      isLast ? 'text-primary-light' : 'text-text'
                    }`}
                  >
                    {ch.judul}
                    {ch.slug === chapters[0]?.slug && !read.includes(ch.slug) && (
                      <span className="ml-2 rounded bg-primary px-1.5 py-0.5 text-[0.625rem] text-white">Baru</span>
                    )}
                  </p>
                  {ch.update && (
                    <p className="mt-0.5 text-xs text-muted">{ch.update}</p>
                  )}
                </div>
                {isLast && (
                  <span className="shrink-0 rounded-full border border-primary/40 bg-primary/20 px-2.5 py-0.5 text-[0.625rem] font-semibold text-primary-light">
                    Terakhir
                  </span>
                )}
              </Link>
              <button type="button" disabled={sibuk || unduhan.includes(ch.slug)} onClick={() => unduh([ch.slug])}
                aria-label={unduhan.includes(ch.slug) ? `${ch.judul} sudah diunduh` : `Unduh ${ch.judul}`}
                className="shrink-0 rounded-xl border border-border bg-surface p-3 text-text disabled:opacity-60">
                {unduhan.includes(ch.slug) ? <Check className="h-4 w-4 text-emerald-400" /> : <Download className="h-4 w-4" />}
              </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
          Chapter nggak ditemukan.
        </div>
      )}
    </section>
  );
}