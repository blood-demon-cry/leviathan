'use client';

// Server Blacklist untuk super admin: daftar dan diagnosa. Sampul dan halaman komik tidak ditampilkan.
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ChapterData, ComicCardItem, ComicDetail } from '@/types/comic';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSuperAdmin } from '@/lib/useSuperAdmin';
import { getProxiedImageUrl } from '@/lib/image';

const SERVER = [
  ['semua', 'Semua'], ['komikcast', 'Server 1'], ['josei', 'Server 2'], ['komikstation', 'Server 3'], ['komiku', 'Server 4'],
  ['komikid', 'Server 5'], ['mgkomik', 'Server 6'], ['shinigami', 'Server 7'], ['hatsu', 'Server 8'], ['siikomik', 'Server 9'], ['mangadex', 'Server 10'],
] as const;

interface Daftar {
  hasil: ComicCardItem[];
  hasMore: boolean;
  gagal: string[];
}

async function minta<T>(params: Record<string, string>): Promise<T> {
  const token = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session?.access_token;
  const res = await fetch(`/api/admin/blacklist?${new URLSearchParams(params)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

const pesan = (e: unknown) => (e instanceof Error ? e.message : 'Gagal memuat');
const KOTAK = 'rounded-2xl border border-border bg-surface p-3';
const TOMBOL = 'rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-text';

export default function BlacklistPage() {
  const { admin, ready } = useSuperAdmin();
  const [source, setSource] = useState('semua');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ComicCardItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [info, setInfo] = useState('');
  const [detail, setDetail] = useState<ComicDetail | null>(null);
  const [hasilCek, setHasilCek] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!admin) return;
    let aktif = true;
    setInfo('Memuat…');
    minta<Daftar>({ source, page: String(page) })
      .then((d) => {
        if (!aktif) return;
        setItems((lama) => {
          const gabung = page === 1 ? d.hasil : [...lama, ...d.hasil];
          return [...new Map(gabung.map((x) => [`${x.source}/${x.slug}`, x])).values()];
        });
        setHasMore(d.hasMore);
        setInfo(d.gagal.length ? `Server gagal dimuat: ${d.gagal.join(', ')}` : '');
      })
      .catch((e) => aktif && setInfo(pesan(e)));
    return () => {
      aktif = false;
    };
  }, [admin, source, page]);

  const buka = async (x: ComicCardItem) => {
    setInfo('Memuat detail…');
    try {
      setDetail(await minta<ComicDetail>({ source: x.source, slug: x.slug }));
      setHasilCek({});
      setInfo('');
    } catch (e) {
      setInfo(`${x.judul}: ${pesan(e)}`);
    }
  };

  /** Semua halaman diunduh untuk dicek statusnya, tanpa ditampilkan. */
  const cekChapter = useCallback(async (src: string, slug: string) => {
    const tulis = (t: string) => setHasilCek((h) => ({ ...h, [slug]: t }));
    tulis('Mengecek…');
    try {
      const d = await minta<ChapterData>({ source: src, chapter: slug });
      const rusak: number[] = [];
      for (let i = 0; i < d.gambar.length; i += 4) {
        await Promise.all(
          d.gambar.slice(i, i + 4).map(async (g, j) => {
            const ok = await fetch(getProxiedImageUrl(g))
              .then((r) => r.ok && Boolean(r.headers.get('content-type')?.startsWith('image/')))
              .catch(() => false);
            if (!ok) rusak.push(i + j + 1);
          })
        );
      }
      rusak.sort((a, b) => a - b);
      tulis(
        !d.gambar.length ? 'Tidak ada halaman'
          : rusak.length ? `${d.gambar.length} halaman, gagal: ${rusak.join(', ')}`
          : `${d.gambar.length} halaman, semua oke`
      );
    } catch (e) {
      tulis(pesan(e));
    }
  }, []);

  if (!ready) return null;
  if (!admin) {
    return (
      <div className={`${KOTAK} flex flex-col items-center px-6 py-16 text-center`}>
        <Lock className="h-6 w-6 text-muted" />
        <p className="mt-2 text-base font-semibold text-text">Komik tidak tersedia</p>
        <p className="mt-1 text-sm text-muted">Server Blacklist digembok.</p>
        <Link href="/komik" className="mt-4 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white">
          Balik ke Daftar Komik
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="flex items-center gap-2 text-base font-bold text-text">
          <Lock className="h-4 w-4" /> Blacklist (super admin)
        </h1>
        <Link href="/komik" className="text-xs text-muted">Keluar</Link>
      </div>

      {detail ? (
        <>
          <button type="button" onClick={() => setDetail(null)} className={`${TOMBOL} inline-flex items-center gap-1`}>
            <ArrowLeft className="h-3 w-3" /> Daftar
          </button>
          <div className={`${KOTAK} space-y-1 text-xs text-muted`}>
            <p className="text-sm font-semibold text-text">{detail.judul}</p>
            <p>{detail.source}/{detail.slug}</p>
            <p>Genre: {detail.genres.map((g) => g.nama).join(', ') || 'kosong'}</p>
            <p>{detail.totalChapter} chapter</p>
          </div>
          {detail.chapters.map((c) => (
            <div key={c.slug} className={`${KOTAK} flex items-center justify-between gap-2`}>
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-text">{c.judul}</p>
                {hasilCek[c.slug] && <p className="text-muted">{hasilCek[c.slug]}</p>}
              </div>
              <button type="button" onClick={() => cekChapter(detail.source, c.slug)} className={TOMBOL}>Cek</button>
            </div>
          ))}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {SERVER.map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setSource(value);
                  setPage(1);
                  setItems([]);
                }}
                className={`${TOMBOL} ${source === value ? '!border-primary !bg-primary !text-white' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
          {items.map((x) => (
            <button key={`${x.source}/${x.slug}`} type="button" onClick={() => buka(x)} className={`${KOTAK} block w-full text-left`}>
              <p className="text-sm font-semibold text-text">{x.judul}</p>
              <p className="text-xs text-muted">
                {[SERVER.find(([v]) => v === x.source)?.[1] || x.source, x.chapterTerbaru, x.update].filter(Boolean).join(' • ')}
              </p>
            </button>
          ))}
          {!items.length && !info && <p className="text-xs text-muted">Tidak ada di halaman ini.</p>}
          {hasMore && (
            <button type="button" onClick={() => setPage((p) => p + 1)} className={TOMBOL}>Muat lainnya</button>
          )}
        </>
      )}
      {info && <p role="alert" className="text-xs text-muted">{info}</p>}
    </div>
  );
}
