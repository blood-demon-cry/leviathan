'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowDownUp, Clock, LayoutGrid, List, RefreshCw, Search, Server, Trash2 } from 'lucide-react';
import { CoverImage } from '@/components/komik/CoverImage';
import { SERVERS } from '@/lib/servers';
import { sinkronKoleksi } from '@/lib/cloudBackup';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { clearHistory, getHistory, removeHistory, type HistoryItem } from '@/lib/storage';

function hariIni(ts: number): string {
  const hari = new Date(ts).toDateString();
  if (hari === new Date().toDateString()) return 'Hari ini';
  if (hari === new Date(Date.now() - 86_400_000).toDateString()) return 'Kemarin';
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function Riwayat() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [cari, setCari] = useState('');
  const [lama, setLama] = useState(false);
  const [yakin, setYakin] = useState(false);
  const [kisi, setKisi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState('');
  const { user } = useSession();

  const sinkron = async () => {
    const db = getSupabaseBrowserClient();
    if (!db || !user) return;
    setSibuk(true);
    setGagal('');
    try {
      await sinkronKoleksi(db, user.id);
      setItems(getHistory());
    } catch (e) {
      setGagal((e as { message?: string }).message || 'Sinkronisasi gagal, coba lagi.');
    } finally {
      setSibuk(false);
    }
  };
  useEffect(() => setItems(getHistory()), []);

  const tampil = items
    .filter((x) => x.judul.toLowerCase().includes(cari.trim().toLowerCase()))
    .sort((a, b) => (lama ? a.readAt - b.readAt : b.readAt - a.readAt));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
        <Server className="h-5 w-5 shrink-0 text-primary-light" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-text">{user ? 'Riwayat akun' : 'Riwayat di perangkat ini'} <span className="text-[0.6875rem] font-normal text-muted">{items.length}/100</span></p>
          <p className="text-[0.6875rem] text-muted">{gagal || (user ? 'Tekan sinkron untuk menyimpan ke server.' : 'Masuk untuk menyimpan ke server.')}</p>
        </div>
        {user && (
          <button type="button" onClick={sinkron} disabled={sibuk} aria-label="Sinkronkan riwayat" className="rounded-xl bg-primary/15 p-2.5 text-primary-light disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${sibuk ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex gap-2">
      <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3">
        <Search className="h-4 w-4 text-muted" />
        <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari riwayat…" className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-text outline-none" />
      </label>
      <button type="button" onClick={() => setKisi(!kisi)} aria-label={kisi ? 'Tampilan daftar' : 'Tampilan kisi'} className="flex w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-primary-light">
        {kisi ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
      </button>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <button type="button" onClick={() => setLama(!lama)} className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 px-3 py-2 font-semibold text-primary-light">
          <ArrowDownUp className="h-3.5 w-3.5" /> {lama ? 'Terlama dahulu' : 'Terbaru dahulu'}
        </button>
        <span className="ml-auto text-muted">{tampil.length} komik</span>
        {items.length > 0 && (
          <button type="button" onBlur={() => setYakin(false)} onClick={() => { if (!yakin) return setYakin(true); clearHistory(); setItems([]); setYakin(false); }} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 font-semibold text-rose-300">
            <Trash2 className="h-3.5 w-3.5" /> {yakin ? 'Tekan lagi' : 'Hapus riwayat'}
          </button>
        )}
      </div>

      {!tampil.length && <p className="py-14 text-center text-sm text-muted">{items.length ? 'Judul tidak ketemu.' : 'Riwayat bacaan kamu masih kosong.'}</p>}

      <div className={kisi ? 'grid grid-cols-3 items-start gap-2' : 'space-y-2'}>
      {tampil.map((x, i) => (
        <div key={`${x.source}/${x.slug}`} className="min-w-0 space-y-2">
          {!kisi && (i === 0 || hariIni(tampil[i - 1].readAt) !== hariIni(x.readAt)) && (
            <h2 className="border-l-4 border-primary pl-2 text-sm font-bold text-text">{hariIni(x.readAt)}</h2>
          )}
          <div className={`flex gap-2 rounded-2xl border border-border bg-surface p-2 ${kisi ? 'flex-col' : 'items-center'}`}>
            <Link href={`/chapter/${encodeURIComponent(x.source)}/${x.chapterSlug.split('/').map(encodeURIComponent).join('/')}`} className={`flex min-w-0 flex-1 gap-3 ${kisi ? 'flex-col' : ''}`}>
              <span className={`shrink-0 overflow-hidden rounded-lg bg-surface-elevated ${kisi ? 'aspect-[2/3] w-full' : 'h-24 w-16'}`}>
                <CoverImage src={x.cover} judul={x.judul} className="h-full w-full object-cover" />
              </span>
              <span className="min-w-0 space-y-1.5 py-0.5">
                <span className="line-clamp-2 text-sm font-semibold text-text">{x.judul}</span>
                <span className="block truncate text-xs text-muted">
                  <span className="mr-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[0.625rem] font-semibold text-primary-light">{SERVERS.find((s) => s.value === x.source)?.label ?? x.source}</span>
                  {x.chapterTitle}
                </span>
                <span className="inline-flex items-center gap-1 text-[0.6875rem] text-muted">
                  <Clock className="h-3 w-3" /> {new Date(x.readAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
            </Link>
            <button type="button" aria-label={`Hapus ${x.judul} dari riwayat`} onClick={() => { removeHistory(x.source, x.slug); setItems(getHistory()); }} className="p-2 text-muted"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      </div>
    </div>
  );
}
