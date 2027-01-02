'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getProxiedImageUrl } from '@/lib/image';

/** Alamat asli gambar, tanpa lewat proxy kita. */
function langsung(src: string): string {
  if (src.startsWith('/api/image?')) return new URLSearchParams(src.split('?')[1]).get('u') || '';
  return /^https?:\/\//i.test(src) ? src : '';
}

/** c=1: proxy menyimpan gambar ini sebagai cover. */
function lewatProxy(src: string): string {
  const u = getProxiedImageUrl(src);
  return u.startsWith('/api/image?') ? `${u}&c=1` : u;
}

/** Cover MangaDex diambil langsung dulu: proxy server bisa ditolak CDN-nya. */
const cobaan = (src: string) => {
  const urutan = [lewatProxy(src), langsung(src)].filter(Boolean);
  return langsung(src).startsWith('https://uploads.mangadex.org/') ? urutan.reverse() : urutan;
};

/** Urutan: proxy, alamat asli (MangaDex kebalikannya), AniList atau sumber lain, lalu "No Cover". */
export function CoverImage({ src, judul, className }: { src: string; judul: string; className?: string }) {
  const [daftar, setDaftar] = useState(() => cobaan(src));
  const [i, setI] = useState(0);
  const [sudahCari, setSudahCari] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setDaftar(cobaan(src));
    setI(0);
    setSudahCari(false);
  }, [src]);

  const gagal = useCallback(() => setI((n) => n + 1), []);

  // Gambar bisa sudah gagal sebelum React aktif, jadi onError tidak terpanggil
  useEffect(() => {
    const el = ref.current;
    if (el?.complete && el.naturalWidth === 0) gagal();
  }, [gagal]);

  // Gambar yang menggantung tidak memicu onError: beri batas 6 detik, dihitung sejak tampil di layar
  const habis = i >= daftar.length;
  const terakhir = sudahCari && i === daftar.length - 1;
  useEffect(() => {
    const el = ref.current;
    if (!el || habis || terakhir) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const pantau = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (e.isIntersecting) t = setTimeout(() => { if (!el.complete || el.naturalWidth === 0) gagal(); }, 6000);
    });
    pantau.observe(el);
    return () => {
      clearTimeout(t);
      pantau.disconnect();
    };
  }, [i, daftar, habis, terakhir, gagal]);

  // Semua cobaan habis: cari cadangan, sekali saja
  useEffect(() => {
    if (!habis || sudahCari) return;
    let batal = false;
    fetch(`/api/cover?judul=${encodeURIComponent(judul)}`)
      .then((r) => (r.ok ? r.json() : { covers: [] }))
      .then((j: { covers: string[] }) => {
        if (batal) return;
        setDaftar((lama) => [...lama, ...j.covers.flatMap(cobaan).filter((u) => !lama.includes(u))]);
        setSudahCari(true);
      })
      .catch(() => !batal && setSudahCari(true));
    return () => {
      batal = true;
    };
  }, [habis, sudahCari, judul]);

  if (habis) {
    return (
      <div className={`flex items-center justify-center text-xs text-muted ${className || ''}`}>
        {sudahCari ? 'No Cover' : 'Memuat cover…'}
      </div>
    );
  }

  return (
    <img
      key={daftar[i]}
      ref={ref}
      src={daftar[i]}
      alt={judul}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={gagal}
      className={`min-h-[1px] ${className || ''}`}
    />
  );
}
