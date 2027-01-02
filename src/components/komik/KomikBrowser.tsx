'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { ComicCardItem, GenreItem } from '@/types/comic';
import { ComicListCard } from './ComicListCard';
import { dedupeComics, releaseAge } from '@/lib/dedupe';
import { tanggalIso } from '@/lib/komikstation';
import { SERVERS, serverAktif } from '@/lib/servers';

function mergeUnique(prev: ComicCardItem[], next: ComicCardItem[]): ComicCardItem[] {
  return dedupeComics([...prev, ...next]);
}

/** Umur update dalam menit. Yang waktunya tidak diketahui ditaruh paling bawah. */
function umur(x: ComicCardItem): number {
  const menit = releaseAge(x);
  if (menit !== null) return menit;
  const t = Date.parse(tanggalIso(x.update || ''));
  return Number.isFinite(t) ? (Date.now() - t) / 60000 : Number.MAX_SAFE_INTEGER;
}

/** Update paling baru di atas. */
const urutTerbaru = (list: ComicCardItem[]): ComicCardItem[] => [...list].sort((a, b) => umur(a) - umur(b));

export function KomikBrowser() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialQ = searchParams.get('q') || '';
  const initialTipe = searchParams.get('tipe') || '';
  const initialGenre = searchParams.get('genre') || '';

  const [query, setQuery] = useState(initialQ);
  const [source, setSource] = useState(''); // diisi setelah pilihan tersimpan terbaca
  const [tipe, setTipe] = useState(initialTipe);
  const [genreSlug, setGenreSlug] = useState(initialGenre);
  const [filterOpen, setFilterOpen] = useState(Boolean(initialGenre));

  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [loadingGenres, setLoadingGenres] = useState(false);

  const [items, setItems] = useState<ComicCardItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isSearchMode = Boolean(searchParams.get('q')?.trim());
  const isGenreMode = !isSearchMode && Boolean(genreSlug);

  useEffect(() => {
    if (!source) return;
    let active = true;
    const loadGenres = async () => {
      setLoadingGenres(true);
      setGenres([]);
      try {
        const res = await fetch(
          `/api/genres?source=${encodeURIComponent(source)}`
        );
        const data = (await res.json()) as { genres?: GenreItem[] };
        if (active && res.ok && Array.isArray(data.genres)) {
          setGenres(data.genres);
        }
      } catch {
        if (active) setGenres([]);
      } finally {
        if (active) setLoadingGenres(false);
      }
    };
    loadGenres();
    return () => {
      active = false;
    };
  }, [source]);

  // Hanya respons dari request terakhir yang boleh mengubah state
  const requestRef = useRef(0);

  const fetchList = useCallback(
    async (
      qVal: string,
      srcVal: string,
      tipeVal: string,
      genreVal: string,
      pageNum: number,
      append: boolean
    ) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg('');
      const requestId = ++requestRef.current;
      const isStale = () => requestId !== requestRef.current;

      try {
        if (qVal.trim()) {
          const url = `/api/search?q=${encodeURIComponent(
            qVal.trim()
          )}&limit=60`;
          const res = await fetch(url);
          const data = await res.json();
          if (isStale()) return;
          if (!res.ok) throw new Error(data.error || 'Pencarian gagal');
          setItems(data.hasil || []);
          setHasMore(false);
        } else if (genreVal) {
          const url = `/api/genre?slug=${encodeURIComponent(
            genreVal
          )}&source=${encodeURIComponent(srcVal)}&page=${pageNum}&limit=24`;
          const res = await fetch(url);
          const data = await res.json();
          if (isStale()) return;
          if (!res.ok) throw new Error(data.error || 'Gagal memuat genre');
          const nextItems: ComicCardItem[] = data.hasil || [];
          setItems((prev) => urutTerbaru(append ? mergeUnique(prev, nextItems) : nextItems));
          setHasMore(data.nextPage !== null && data.nextPage !== undefined);
          setPage(pageNum);
        } else {
          const url = `/api/pustaka?source=${encodeURIComponent(
            srcVal
          )}&tipe=${encodeURIComponent(tipeVal)}&page=${pageNum}&limit=30`;
          const res = await fetch(url);
          const data = await res.json();
          if (isStale()) return;
          if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar komik');
          const nextItems: ComicCardItem[] = data.hasil || [];
          setItems((prev) => urutTerbaru(append ? mergeUnique(prev, nextItems) : nextItems));
          setHasMore(Boolean(data.hasMore));
          setPage(pageNum);
        }
      } catch (e) {
        if (isStale()) return;
        setErrorMsg(
          e instanceof Error ? e.message : 'Terjadi kesalahan saat memuat data.'
        );
      } finally {
        if (isStale()) return;
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    const qUrl = searchParams.get('q') || '';
    const srcUrl = serverAktif(searchParams.get('source'));
    const tipeUrl = searchParams.get('tipe') || '';
    const genreUrl = searchParams.get('genre') || '';
    setQuery(qUrl);
    setSource(srcUrl);
    setTipe(tipeUrl);
    setGenreSlug(genreUrl);
    setPage(1);
    fetchList(qUrl, srcUrl, tipeUrl, genreUrl, 1, false);
  }, [searchParams, fetchList]);

  const applyParams = (
    nextQ: string,
    nextSource: string,
    nextTipe: string,
    nextGenre: string
  ) => {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set('q', nextQ.trim());
    if (nextSource) params.set('source', nextSource);
    if (!nextGenre && nextTipe) params.set('tipe', nextTipe);
    if (nextGenre) params.set('genre', nextGenre);
    const qs = params.toString();
    router.push(qs ? `/komik?${qs}` : '/komik');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyParams(query, source, tipe, '');
  };

  const handleClearSearch = () => {
    setQuery('');
    applyParams('', source, tipe, genreSlug);
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    fetchList(query, source, tipe, genreSlug, nextPage, true);
  };

  const activeGenreName =
    genres.find((g) => g.slug === genreSlug)?.nama || genreSlug;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-text">Daftar Komik</h1>
          <p className="text-xs text-muted">{SERVERS.find((s) => s.value === source)?.label}</p>
        </div>
        <button
          type="button"
          onClick={() => setFilterOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            filterOpen || genreSlug
              ? 'border-primary bg-primary/20 text-primary-light'
              : 'border-border bg-surface text-muted hover:text-text'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filter
        </button>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="relative flex items-center gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul komik..."
            className="w-full rounded-xl border border-border bg-surface py-2.5 pl-9 pr-9 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          Cari
        </button>
      </form>

      {/* Filter Panel */}
      {filterOpen && !isSearchMode && (
        <div className="space-y-3 rounded-2xl border border-border bg-surface p-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-semibold text-muted">Genre</p>
              {genreSlug && (
                <button
                  type="button"
                  onClick={() => applyParams('', source, tipe, '')}
                  className="text-[0.6875rem] font-medium text-primary-light hover:underline"
                >
                  Reset genre
                </button>
              )}
            </div>
            {loadingGenres ? (
              <p className="text-xs text-muted">Memuat genre...</p>
            ) : (
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                {/* Semua komik di server yang dipilih */}
                <button
                  type="button"
                  aria-pressed={!genreSlug && !tipe}
                  onClick={() => applyParams('', source, '', '')}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    !genreSlug && !tipe
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-bg text-muted hover:text-text'
                  }`}
                >
                  Semua
                </button>
                {genres.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() =>
                      applyParams(
                        '',
                        source,
                        '',
                        genreSlug === g.slug ? '' : g.slug
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      genreSlug === g.slug
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-bg text-muted hover:text-text'
                    }`}
                  >
                    {g.nama}
                  </button>
                ))}
                {!genres.length && <p className="w-full text-xs text-muted">Daftar genre tidak tersedia untuk server ini.</p>}
              </div>
            )}
          </div>
        </div>
      )}

      {isSearchMode && (
        <p className="text-xs text-muted">
          Hasil pencarian untuk{' '}
          <span className="font-semibold text-text">
            &ldquo;{searchParams.get('q')}&rdquo;
          </span>{' '}
          ({items.length} komik)
        </p>
      )}

      {!isSearchMode && !isGenreMode && tipe && (
        <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
          <span className="text-text">
            Tipe: <strong className="capitalize text-primary-light">{tipe}</strong>
          </span>
          <button type="button" onClick={() => applyParams('', source, '', '')} className="font-semibold text-primary-light hover:underline">
            Hapus
          </button>
        </div>
      )}

      {isGenreMode && (
        <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs">
          <span className="text-text">
            Genre: <strong className="text-primary-light">{activeGenreName}</strong>
          </span>
          <button
            type="button"
            onClick={() => applyParams('', source, tipe, '')}
            className="font-semibold text-primary-light hover:underline"
          >
            Hapus
          </button>
        </div>
      )}

      {errorMsg && items.length === 0 && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="flex gap-3 rounded-2xl border border-border bg-surface p-2.5"
            >
              <div className="h-28 w-20 animate-pulse rounded-xl bg-surface-elevated" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-4 w-3/4 animate-pulse rounded bg-surface-elevated" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface-elevated" />
                <div className="h-3 w-full animate-pulse rounded bg-surface-elevated" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((comic) => (
              <ComicListCard
                key={`${comic.source}/${comic.slug}`}
                comic={comic}
              />
            ))}
          </div>

          {errorMsg && <p className="text-center text-sm text-rose-300">{errorMsg}</p>}

          {hasMore && !isSearchMode && (
            <div className="flex justify-center pt-3">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-text transition hover:border-primary/60 hover:text-primary-light disabled:opacity-50"
              >
                {loadingMore ? 'Memuat...' : 'Muat lainnya'}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-border bg-surface px-6 py-14 text-center text-sm text-muted">
          Tidak ada komik yang cocok.
        </div>
      )}
    </div>
  );
}