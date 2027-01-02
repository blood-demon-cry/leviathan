'use client';

import { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, Loader2, Plus, Search, X } from 'lucide-react';
import { useLaguSaya } from '@/lib/laguSaya';
import type { Lagu } from '@/lib/room';
import type { Room } from './useRoom';

// Tiap kategori = beberapa penyanyi. Kata umum seperti "lagu terpopuler" hanya memberi kompilasi berjam-jam.
const KATEGORI = [
  ['Untukmu', ''],
  ['Indonesia', 'tulus official music video|bernadya official music video|mahalini official music video'],
  ['Barat', 'bruno mars official video|taylor swift official video|the weeknd official video'],
  ['K-Pop', 'newjeans official mv|blackpink official mv|bts official mv'],
  ['Anime', 'yoasobi official music video|lisa anime opening official|official hige dandism anime'],
  ['Galau', 'nadin amizah official|juicy luicy official music video|mahalini sial official'],
  ['Santai', 'pamungkas official music video|sal priadi official music video|reality club official'],
] as const;
type Bagian = 'beranda' | 'cari' | 'simpan' | 'antrean';

// Disimpan di luar komponen supaya pindah tab tidak memuat ulang
const ingatan = new Map<string, Lagu[]>();
const detik = (d?: string) => String(d || '').split(':').reduce((a, b) => a * 60 + Number(b), 0);

async function ambil(param: string): Promise<Lagu[]> {
  const lama = ingatan.get(param);
  if (lama) return lama;
  const r = await fetch(`/api/musik?${param}`);
  if (!r.ok) throw new Error();
  const d: Lagu[] = await r.json();
  if (d.length) ingatan.set(param, d);
  return d;
}

/** Tab Lagu di room: beranda rekomendasi, pencarian, Lagu saya, dan antrean. */
export function RoomLagu({ room }: { room: Room }) {
  const { simpan, tersimpan, toggleSimpan } = useLaguSaya();
  const [bagian, setBagian] = useState<Bagian>('beranda');
  const [kategori, setKategori] = useState('');
  const [beranda, setBeranda] = useState<Lagu[]>([]);
  const [cari, setCari] = useState('');
  const [hasil, setHasil] = useState<Lagu[]>([]);
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState('');
  const [ulang, setUlang] = useState(0);

  // "Untukmu" mengikuti lagu yang terakhir disimpan; kalau belum ada, lagu populer
  const acuan = simpan[simpan.length - 1]?.videoId || '';

  useEffect(() => {
    let batal = false;
    const pendek = (d: Lagu[]) => d.filter((l) => detik(l.duration) <= 600); // buang kompilasi panjang
    // Gabungan beberapa pencarian, diselang-seling; yang gagal dilewati
    async function campur(kunci: string) {
      const hasil = await Promise.allSettled(kunci.split('|').map((q) => ambil(`q=${encodeURIComponent(q)}`)));
      if (hasil.every((h) => h.status === 'rejected')) throw new Error();
      const daftar = hasil.map((h) => (h.status === 'fulfilled' ? pendek(h.value).slice(0, 6) : []));
      const urut = Array.from({ length: 6 }, (_, i) => daftar.flatMap((d) => (d[i] ? [d[i]] : []))).flat();
      return [...new Map(urut.map((l) => [l.videoId, l])).values()];
    }
    async function muat() {
      if (kategori) return campur(kategori);
      const radio = acuan ? pendek(await ambil(`antrean=${acuan}`).catch(() => [])) : [];
      return radio.length ? radio : campur(KATEGORI[1][1]);
    }
    setBeranda([]); setProses(true); setPesan('');
    muat()
      .then((d) => {
        if (batal) return;
        setBeranda(d);
        if (!d.length) setPesan('Belum ada rekomendasi. Coba cari lagunya langsung.');
      })
      .catch(() => { if (!batal) setPesan('Rekomendasi gagal dimuat.'); })
      .finally(() => { if (!batal) setProses(false); });
    return () => { batal = true; };
  }, [kategori, acuan, ulang]);

  async function mencari(e: React.FormEvent) {
    e.preventDefault();
    if (!cari.trim()) return;
    setBagian('cari'); setProses(true); setPesan(''); setHasil([]);
    try {
      const d = await ambil(`q=${encodeURIComponent(cari.trim())}`);
      setHasil(d);
      if (!d.length) setPesan('Lagu tidak ditemukan. Coba kata lain.');
    } catch {
      setPesan('Pencarian gagal. Coba lagi sebentar.');
    } finally {
      setProses(false);
    }
  }

  const daftar = { beranda, cari: hasil, simpan, antrean: room.antrean }[bagian];
  const kosong = {
    beranda: '',
    cari: 'Ketik judul lagu lalu tekan enter.',
    simpan: 'Tekan ikon simpan pada lagu, nanti muncul di sini.',
    antrean: 'Antrean kosong. Lagu lanjut otomatis dari radio.',
  }[bagian];
  const ikon = 'grid h-10 w-10 shrink-0 place-items-center';

  return (
    <div className="space-y-3">
      <form onSubmit={mencari} className="flex items-center gap-2 rounded-xl bg-surface-elevated px-3">
        <Search className="h-4 w-4 text-muted" />
        <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari judul atau penyanyi" aria-label="Cari lagu" className="w-full bg-transparent py-2.5 text-base outline-none" />
      </form>

      <div className="tanpa-scrollbar flex gap-2 overflow-x-auto text-xs font-semibold">
        {([['beranda', 'Beranda'], ['cari', 'Hasil cari'], ['simpan', `Lagu saya (${simpan.length})`], ['antrean', `Antrean (${room.antrean.length})`]] as const).map(([id, label]) => (
          <button key={id} aria-pressed={bagian === id} onClick={() => { setBagian(id); setPesan(''); }} className={`shrink-0 rounded-full px-3 py-1.5 ${bagian === id ? 'bg-primary text-white' : 'bg-surface-elevated text-muted'}`}>{label}</button>
        ))}
      </div>

      {bagian === 'beranda' && (
        <div className="tanpa-scrollbar flex gap-2 overflow-x-auto text-xs">
          {KATEGORI.map(([label, q]) => (
            <button key={label} aria-pressed={kategori === q} onClick={() => setKategori(q)} className={`shrink-0 rounded-full border px-3 py-1 ${kategori === q ? 'border-primary text-primary-light' : 'border-border text-muted'}`}>{label}</button>
          ))}
        </div>
      )}

      <p role="status" className="text-xs text-muted">{pesan || (room.bolehAtur ? 'Ketuk lagu untuk putar sekarang, + untuk antre.' : 'Tekan + untuk usul lagu ke antrean.')}</p>
      {proses && (bagian === 'beranda' || bagian === 'cari') && <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted" /></div>}
      {!daftar.length && !proses && kosong && <p className="py-4 text-center text-sm text-muted">{kosong}</p>}
      {bagian === 'beranda' && !beranda.length && !proses && <button onClick={() => setUlang(ulang + 1)} className="w-full rounded-full bg-surface-elevated py-2 text-xs font-semibold">Muat lagi</button>}

      <ul>
        {daftar.map((l) => (
          <li key={l.videoId} className="flex items-center">
            <button
              onClick={() => { room.perintah({ aksi: 'putar', lagu: l }); setPesan(`Memutar ${l.title}`); }}
              disabled={!room.bolehAtur || bagian === 'antrean'}
              className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"
            >
              <img src={l.thumbnail} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
              <span className="line-clamp-2 flex-1 text-sm">{l.title}</span>
              <span className="text-xs text-muted">{l.duration}</span>
            </button>
            <button onClick={() => toggleSimpan(l)} aria-label={tersimpan(l) ? 'Hapus dari Lagu saya' : 'Simpan ke Lagu saya'} className={`${ikon} ${tersimpan(l) ? 'text-primary-light' : 'text-muted'}`}>
              {tersimpan(l) ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            </button>
            {bagian !== 'antrean' ? (
              <button onClick={() => { room.perintah({ aksi: 'tambah', lagu: l }); setPesan('Dikirim ke antrean.'); }} aria-label="Tambah ke antrean" className={`${ikon} text-primary-light`}><Plus className="h-5 w-5" /></button>
            ) : room.bolehAtur && (
              <button onClick={() => room.perintah({ aksi: 'hapus', id: l.videoId })} aria-label="Hapus dari antrean" className={`${ikon} text-muted`}><X className="h-4 w-4" /></button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
