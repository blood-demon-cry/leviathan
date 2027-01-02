'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowDownAZ, Bookmark, Clock, Folder, LayoutGrid, List, MoreVertical, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { CoverImage } from '@/components/komik/CoverImage';
import { Lembar } from '@/components/ui/Lembar';
import { SERVERS } from '@/lib/servers';
import { sinkronKoleksi } from '@/lib/cloudBackup';
import { getBookmarks, getComicHistory, getGroups, saveGroups, toggleBookmark, type BookmarkGroup, type BookmarkItem } from '@/lib/storage';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

type Urutan = 'ditambahkan' | 'update' | 'az';
const URUTAN = [
  { key: 'ditambahkan', label: 'Terbaru ditambahkan', icon: Bookmark },
  { key: 'update', label: 'Update terbaru', icon: Clock },
  { key: 'az', label: 'A–Z', icon: ArrowDownAZ },
] as const;
const banding: Record<Urutan, (a: BookmarkItem, b: BookmarkItem) => number> = {
  ditambahkan: (a, b) => b.addedAt - a.addedAt,
  update: (a, b) => (b.updatedAt ?? b.addedAt) - (a.updatedAt ?? a.addedAt),
  az: (a, b) => a.judul.localeCompare(b.judul, 'id'),
};
const VIEW_KEY = 'leviathan_koleksi_tampilan';
const BOX = 'rounded-xl border border-border bg-surface';

const kunci = (x: BookmarkItem) => `${x.source}/${x.slug}`;
const href = (x: BookmarkItem) => `/komik/${encodeURIComponent(x.source)}/${encodeURIComponent(x.slug)}`;

function lencana(ts?: number): string {
  if (!ts) return '';
  const jam = Math.floor((Date.now() - ts) / 3_600_000);
  if (jam < 1) return 'Baru saja';
  if (jam < 24) return `${jam} jam lalu`;
  return jam < 24 * 7 ? `${Math.floor(jam / 24)} hari lalu` : '';
}

export function Koleksi() {
  const { user } = useSession();
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [groups, setGroups] = useState<BookmarkGroup[]>([]);
  const [urutan, setUrutan] = useState<Urutan>('ditambahkan');
  const [daftar, setDaftar] = useState(true);
  const [cari, setCari] = useState<string | null>(null);
  const [aktif, setAktif] = useState('');
  const [namaBaru, setNamaBaru] = useState<string | null>(null);
  const [menu, setMenu] = useState<BookmarkItem | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState('');

  const muat = useCallback(() => {
    setItems(getBookmarks());
    setGroups(getGroups());
  }, []);

  useEffect(() => {
    muat();
    try { setDaftar(localStorage.getItem(VIEW_KEY) !== 'kisi'); } catch {}
  }, [muat]);

  const gantiTampilan = (next: boolean) => {
    setDaftar(next);
    try { localStorage.setItem(VIEW_KEY, next ? 'daftar' : 'kisi'); } catch {}
  };

  const simpanGrup = (next: BookmarkGroup[]) => {
    saveGroups(next);
    setGroups(next);
  };

  const buatGrup = () => {
    const nama = namaBaru?.trim();
    if (!nama) return;
    if (groups.some((g) => g.nama === nama)) return setPesan('Nama grup sudah dipakai.');
    simpanGrup([...groups, { nama, isi: [] }]);
    setNamaBaru(null);
    setPesan('');
  };

  const pindah = (item: BookmarkItem, nama: string) => {
    const id = kunci(item);
    simpanGrup(groups.map((g) => (g.nama !== nama ? g : {
      ...g, isi: g.isi.includes(id) ? g.isi.filter((x) => x !== id) : [...g.isi, id],
    })));
  };

  const hapus = (item: BookmarkItem) => {
    toggleBookmark(item);
    muat();
    setMenu(null);
  };

  const sinkron = async () => {
    const db = getSupabaseBrowserClient();
    if (!db || !user) return setPesan('Masuk dulu supaya koleksi bisa disinkronkan.');
    setSibuk(true);
    setPesan('');
    try {
      await sinkronKoleksi(db, user.id);
      muat();
      setPesan('Koleksi tersinkron.');
    } catch (e) {
      setPesan((e as { message?: string }).message || 'Sinkronisasi gagal, coba lagi.');
    } finally {
      setSibuk(false);
    }
  };

  const grup = groups.find((g) => g.nama === aktif);
  const q = (cari ?? '').trim().toLowerCase();
  const tampil = items
    .filter((x) => x.judul.toLowerCase().includes(q))
    .sort(banding[urutan]);

  const tombolMenu = (item: BookmarkItem, className: string) => (
    <button type="button" onClick={() => setMenu(item)} aria-label={`Opsi ${item.judul}`} className={className}>
      <MoreVertical className="h-4 w-4" />
    </button>
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button type="button" onClick={() => setCari(cari === null ? '' : null)} aria-label="Cari di koleksi" aria-pressed={cari !== null} className={`${BOX} flex w-11 shrink-0 items-center justify-center text-muted`}>
          <Search className="h-4 w-4" />
        </button>
        <button type="button" onClick={sinkron} disabled={sibuk} className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/10 text-xs font-semibold text-primary-light disabled:opacity-60">
          <RefreshCw className={`h-4 w-4 shrink-0 ${sibuk ? 'animate-spin' : ''}`} />
          <span className="truncate">Sinkronisasi koleksi</span>
        </button>
        <div className={`${BOX} flex shrink-0 p-1`}>
          {[{ nilai: false, label: 'Tampilan kisi', Icon: LayoutGrid }, { nilai: true, label: 'Tampilan daftar', Icon: List }].map(({ nilai, label, Icon }) => (
            <button key={label} type="button" onClick={() => gantiTampilan(nilai)} aria-label={label} aria-pressed={daftar === nilai} className={`rounded-lg px-2.5 ${daftar === nilai ? 'bg-primary text-white' : 'text-muted'}`}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      {cari !== null && (
        <input autoFocus value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari judul…" className={`${BOX} w-full px-3 py-2.5 text-sm text-text`} />
      )}
      {pesan && <p role="status" className="text-xs text-muted">{pesan}</p>}

      <div className="flex items-center gap-2 text-sm font-bold text-text">
        <Folder className="h-4 w-4 text-primary-light" />
        Grup bookmark
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[0.6875rem] text-primary-light">{groups.length} rak</span>
      </div>

      <div className="no-scrollbar flex gap-2.5 overflow-x-auto">
        <button type="button" onClick={() => setNamaBaru(namaBaru === null ? '' : null)} className="flex h-36 w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border border-primary/40 bg-surface text-xs font-semibold text-text">
          <span className="rounded-full bg-primary/20 p-2.5 text-primary-light"><Plus className="h-5 w-5" /></span>
          Buat grup
        </button>
        {groups.map((g) => {
          const isi = items.filter((x) => g.isi.includes(kunci(x)));
          return (
            <button key={g.nama} type="button" onClick={() => setAktif(g.nama)} className="relative flex h-36 w-32 shrink-0 flex-col justify-between rounded-2xl border border-border bg-surface p-2.5 text-left">
              <span className="absolute left-2 top-2 z-10 rounded bg-black/70 px-1.5 text-[0.5625rem] font-bold text-white">Bookmark</span>
              <span className="absolute right-2 top-2 z-10 rounded-md bg-primary px-1.5 text-[0.625rem] font-bold text-white">{isi.length}</span>
              <span className="relative mx-auto block h-20 w-14">
                {isi.slice(0, 3).reverse().map((x, i, a) => (
                  <span key={kunci(x)} className="absolute inset-0 overflow-hidden rounded-lg bg-surface-elevated shadow-md" style={{ transform: `rotate(${(a.length - 1 - i) * 8}deg)` }}>
                    <CoverImage src={x.cover} judul={x.judul} className="h-full w-full object-cover" />
                  </span>
                ))}
                {!isi.length && <Folder className="mx-auto mt-6 h-8 w-8 text-muted/50" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-text">{g.nama}</span>
                <span className="flex justify-between text-[0.6875rem] text-primary-light"><span>{isi.length} komik</span><span>Buka ›</span></span>
              </span>
            </button>
          );
        })}
      </div>

      {namaBaru !== null && (
        <div className="flex gap-2">
          <input autoFocus value={namaBaru} maxLength={30} onChange={(e) => setNamaBaru(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && buatGrup()} placeholder="Nama grup" className={`${BOX} min-w-0 flex-1 px-3 py-2 text-sm text-text`} />
          <button type="button" onClick={buatGrup} className="rounded-xl bg-primary px-4 text-xs font-semibold text-white">Buat</button>
        </div>
      )}

      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {URUTAN.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" onClick={() => setUrutan(key)} aria-pressed={urutan === key} className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${urutan === key ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-muted'}`}>
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {!tampil.length ? (
        <div className={`${BOX} px-6 py-12 text-center text-sm text-muted`}>
          {!items.length ? (
            <>Belum ada bookmark. <Link href="/komik" className="font-semibold text-primary-light">Cari komik</Link></>
          ) : 'Judul tidak ketemu.'}
        </div>
      ) : daftar ? (
        <div className="grid gap-2.5 md:grid-cols-2">
          {tampil.map((x) => (
            <div key={kunci(x)} className={`${BOX} flex items-center gap-3 p-2`}>
              <Link href={href(x)} className="flex min-w-0 flex-1 items-center gap-3">
                <span className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-elevated">
                  <CoverImage src={x.cover} judul={x.judul} className="h-full w-full object-cover" />
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm font-semibold text-text">{x.judul}</span>
                  <span className="mt-1.5 block truncate text-xs text-muted">
                    <span className="mr-1.5 rounded bg-primary/15 px-1.5 py-0.5 text-[0.625rem] font-semibold text-primary-light">{SERVERS.find((s) => s.value === x.source)?.label ?? x.source}</span>
                    {x.chapterTerbaru || x.tipe}
                  </span>
                  <span className="mt-2 inline-block rounded-lg border border-border px-2 py-1 text-[0.6875rem] text-muted">
                    {getComicHistory(x.source, x.slug) ? 'Sedang dibaca' : 'Belum dibaca'}
                  </span>
                </span>
              </Link>
              {tombolMenu(x, 'p-2 text-muted')}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {tampil.map((x) => (
            <div key={kunci(x)} className="relative">
              <Link href={href(x)} className="relative block aspect-[2/3] overflow-hidden rounded-xl border border-border bg-surface-elevated">
                <CoverImage src={x.cover} judul={x.judul} className="h-full w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-2 pb-2 pt-8">
                  <span className="line-clamp-2 text-[0.6875rem] font-semibold leading-tight text-white">{x.judul}</span>
                </span>
                {lencana(x.updatedAt) && (
                  <span className="absolute left-1.5 top-1.5 rounded-md bg-primary px-1.5 py-0.5 text-[0.625rem] font-semibold text-white">{lencana(x.updatedAt)}</span>
                )}
              </Link>
              {tombolMenu(x, 'absolute right-1 top-1 rounded-lg bg-black/60 p-1 text-white')}
            </div>
          ))}
        </div>
      )}

      {grup && (
        <Lembar judul={`${grup.nama} (${items.filter((x) => grup.isi.includes(kunci(x))).length} komik)`} onTutup={() => setAktif('')}>
          <div className="grid grid-cols-3 gap-2">
            {items.filter((x) => grup.isi.includes(kunci(x))).map((x) => (
              <Link key={kunci(x)} href={href(x)} className="min-w-0">
                <span className="block aspect-[2/3] overflow-hidden rounded-xl bg-surface-elevated">
                  <CoverImage src={x.cover} judul={x.judul} className="h-full w-full object-cover" />
                </span>
                <span className="mt-1 block truncate text-[0.6875rem] text-text">{x.judul}</span>
              </Link>
            ))}
          </div>
          {!grup.isi.length && <p className="text-xs text-muted">Grup ini kosong. Tekan titik tiga di komik untuk memasukkannya.</p>}
          <button type="button" onClick={() => { simpanGrup(groups.filter((g) => g !== grup)); setAktif(''); }} className="w-full py-2 text-xs font-semibold text-rose-300">Hapus grup</button>
        </Lembar>
      )}

      {menu && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={() => setMenu(null)}>
          <div role="dialog" aria-label={menu.judul} className="mx-auto max-h-[70vh] w-full max-w-md space-y-2 overflow-y-auto rounded-t-2xl border border-border bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <p className="line-clamp-2 text-sm font-bold text-text">{menu.judul}</p>
            {groups.map((g) => (
              <label key={g.nama} className="flex items-center gap-3 rounded-xl bg-surface-elevated p-3 text-sm text-text">
                <input type="checkbox" checked={g.isi.includes(kunci(menu))} onChange={() => pindah(menu, g.nama)} />
                <span className="truncate">{g.nama}</span>
              </label>
            ))}
            {!groups.length && <p className="text-xs text-muted">Belum ada grup. Buat dulu lewat tombol “Buat grup”.</p>}
            <button type="button" onClick={() => hapus(menu)} className="flex w-full items-center gap-3 rounded-xl p-3 text-sm font-semibold text-rose-300">
              <Trash2 className="h-4 w-4" /> Hapus dari bookmark
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
