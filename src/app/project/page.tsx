'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ComicCard } from '@/components/komik/ComicCard';
import { dedupeComics } from '@/lib/dedupe';
import type { ComicCardItem } from '@/types/comic';

interface Respons {
  hasil?: ComicCardItem[];
  hasMore?: boolean;
  gagal?: string[];
  error?: string;
}

/** Halaman yang isinya sudah tampil semua dilewati, maksimal sebanyak ini per klik. */
const MAKS_LOMPAT = 3;

export default function ProjectPage() {
  const [items, setItems] = useState<ComicCardItem[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [gagal, setGagal] = useState<string[]>([]);
  const pageRef = useRef(1);
  const itemsRef = useRef<ComicCardItem[]>([]);
  const busyRef = useRef(false);

  const muat = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    setError('');
    try {
      for (let i = 0; i < MAKS_LOMPAT; i++) {
        const res = await fetch(`/api/project?page=${pageRef.current}`);
        const data = (await res.json()) as Respons;
        if (!res.ok || !data.hasil) throw new Error(data.error || 'Gagal memuat project');

        const sebelum = itemsRef.current.length;
        itemsRef.current = dedupeComics([...itemsRef.current, ...data.hasil]);
        pageRef.current += 1;
        setItems(itemsRef.current);
        setGagal(data.gagal || []);

        const tambah = itemsRef.current.length > sebelum;
        const lanjut = Boolean(data.hasMore) && (tambah || i < MAKS_LOMPAT - 1);
        setHasMore(lanjut);
        if (tambah || !lanjut) break;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat project');
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  return (
    <div className="space-y-4">
      <h1 className="text-base font-bold text-text">Project Update</h1>

      {gagal.length > 0 && (
        <p className="text-xs text-rose-300">Lagi gagal dimuat: {gagal.join(', ')}</p>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.map((comic) => (
            <ComicCard key={`${comic.source}-${comic.slug}`} comic={comic} badgeText="PROJECT" />
          ))}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <p className="py-8 text-center text-sm text-muted">Belum ada project.</p>
      )}
      {error && <p className="text-center text-sm text-rose-300">{error}</p>}

      {(loading || hasMore || error) && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={muat}
            disabled={loading}
            className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-text disabled:opacity-60"
          >
            {loading ? 'Memuat...' : error ? 'Coba lagi' : 'Muat lainnya'}
          </button>
        </div>
      )}
    </div>
  );
}
