'use client';

import { useEffect, useState } from 'react';
import { ArrowDownUp, ChevronDown, Download, HardDrive, Search, Trash2 } from 'lucide-react';
import { TabKoleksi } from '@/components/pustaka/TabKoleksi';
import { daftarUnduhan, hapusUnduhan, lengkapiCover, siapkanHalaman, type Unduhan } from '@/lib/offline';
import { getProxiedImageUrl } from '@/lib/image';

const mb = (byte: number) => (byte / 1048576).toFixed(1) + ' MB';
const total = (isi: Unduhan[]) => isi.reduce((n, u) => n + u.ukuran, 0);

export default function UnduhanPage() {
  const [list, setList] = useState<Unduhan[] | null>(null);
  const [cari, setCari] = useState('');
  const [urutNama, setUrutNama] = useState(false);
  const [sisa, setSisa] = useState('');

  useEffect(() => {
    const isi = daftarUnduhan();
    setList(isi);
    navigator.storage?.estimate().then(({ quota, usage }) => {
      if (quota) setSisa(`${((quota - (usage ?? 0)) / 1073741824).toFixed(1)} GB kosong`);
    }).catch(() => {});
    // Saat online, perbarui salinan halaman offline supaya tampilannya ikut versi terbaru
    if (isi.length && navigator.onLine) siapkanHalaman().then(lengkapiCover).catch(() => {});
  }, []);
  if (!list) return null;

  const hapus = async (href: string) => {
    await hapusUnduhan(href);
    setList(daftarUnduhan());
  };

  const komik = [...new Set(list.map((u) => `${u.source}|${u.comicSlug}`))]
    .map((k) => ({
      k,
      isi: list.filter((u) => `${u.source}|${u.comicSlug}` === k)
        .sort((a, b) => a.chapterTitle.localeCompare(b.chapterTitle, 'id', { numeric: true })),
    }))
    .filter(({ isi }) => isi[0].comicTitle.toLowerCase().includes(cari.trim().toLowerCase()));
  if (urutNama) komik.sort((a, b) => a.isi[0].comicTitle.localeCompare(b.isi[0].comicTitle, 'id'));

  return (
    <div className="mx-auto max-w-lg space-y-3">
      <h1 className="text-xl font-bold text-text">Koleksi Saya</h1>
      <TabKoleksi aktif="unduhan" />

      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-lg bg-primary/15 px-3 py-2 text-primary-light">{list.length} chapter, {mb(total(list))}</span>
        {sisa && <span className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-muted"><HardDrive className="h-3.5 w-3.5" /> {sisa}</span>}
        <button type="button" onClick={() => setUrutNama(!urutNama)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-primary/40 px-3 py-2 text-primary-light">
          <ArrowDownUp className="h-3.5 w-3.5" /> {urutNama ? 'A–Z' : 'Urutan unduh'}
        </button>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari unduhan…" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-text outline-none" />
      </label>

      {!komik.length && (
        <div className="px-6 py-14 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary-light"><Download className="h-7 w-7" /></span>
          <p className="mt-4 text-sm font-bold text-text">{list.length ? 'Judul tidak ketemu' : 'Belum ada komik unduhan'}</p>
          {!list.length && (
            <>
              <p className="mt-1 text-xs text-muted">Buka halaman komik, lalu tekan ikon unduh di daftar chapter.</p>
              <a href="/komik" className="mt-5 inline-block rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white">Cari komik</a>
            </>
          )}
        </div>
      )}

      {komik.map(({ k, isi }) => (
        <details key={k} className="group rounded-2xl border border-border bg-surface p-2">
          <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
            <Cover src={isi[0].comicCover} judul={isi[0].comicTitle} />
            <span className="min-w-0 flex-1 space-y-1">
              <span className="line-clamp-2 text-sm font-bold text-text">{isi[0].comicTitle}</span>
              {isi[0].comicType && <span className="block text-xs capitalize text-primary-light">{isi[0].comicType}</span>}
              <span className="block text-xs text-muted">{isi.length} chapter, {mb(total(isi))}</span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-muted group-open:rotate-180" />
          </summary>
          <div className="mt-2 space-y-2">
            {isi.map((u) => (
              <div key={u.href} className="flex items-center gap-2 rounded-xl border border-border bg-bg">
                {/* <a> biasa: pindah halaman penuh supaya jalan saat offline */}
                <a href={`/unduhan/baca?c=${encodeURIComponent(u.href)}`} className="min-w-0 flex-1 px-3 py-2.5">
                  <span className="block truncate text-sm font-semibold text-text">{u.chapterTitle}</span>
                  <span className="text-xs text-muted">{mb(u.ukuran)}</span>
                </a>
                <button type="button" aria-label={`Hapus ${u.chapterTitle}`} onClick={() => hapus(u.href)} className="p-3 text-muted">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

// Alamatnya harus sama persis dengan yang disimpan saat mengunduh, supaya tampil saat offline
function Cover({ src, judul }: { src: string; judul: string }) {
  const [gagal, setGagal] = useState(false);
  const kelas = 'h-24 w-16 shrink-0 rounded-lg bg-bg';
  if (!src || gagal) {
    return <span aria-hidden className={`${kelas} flex items-center justify-center text-xl font-bold text-muted`}>{judul.charAt(0)}</span>;
  }
  return <img src={getProxiedImageUrl(src)} alt={`Cover ${judul}`} onError={() => setGagal(true)} className={`${kelas} object-cover`} />;
}
