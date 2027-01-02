'use client';

import { useState } from 'react';
import { Music, Plus, Users } from 'lucide-react';
import { Lembar } from '@/components/ui/Lembar';
import type { Room } from './useRoom';

const tombol = 'rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const isian = 'w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-base outline-none';

export function Saklar({ label, ket, nyala, onUbah }: { label: string; ket: string; nyala: boolean; onUbah: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-muted">{ket}</span>
      </span>
      <input type="checkbox" checked={nyala} onChange={(e) => onUbah(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--primary))]" />
    </label>
  );
}

/** Halaman depan: buat room, gabung pakai kode, atau pilih room publik. */
export function RoomLobi({ room, kodeAwal }: { room: Room; kodeAwal: string }) {
  const [kode, setKode] = useState(kodeAwal);
  const [buat, setBuat] = useState(false);
  const [nama, setNama] = useState('');
  const [publik, setPublik] = useState(true);
  const [bebas, setBebas] = useState(false);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold">Room Music</h1>
          <p className="text-xs text-muted">Dengerin lagu bareng sambil ngobrol.</p>
        </div>
        <button onClick={() => setBuat(true)} className={`${tombol} flex items-center gap-1`}><Plus className="h-4 w-4" />Buat room</button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void room.gabung(kode); }} className="flex gap-2">
        <input value={kode} onChange={(e) => setKode(e.target.value.toUpperCase())} maxLength={6} placeholder="Kode room" aria-label="Kode room" className={isian} />
        <button type="submit" disabled={!kode.trim()} className={tombol}>Gabung</button>
      </form>
      {room.status && <p role="status" className="text-center text-xs text-muted">{room.status}</p>}

      <h2 className="pt-2 text-sm font-bold">Room publik</h2>
      {!room.publik.length && <p className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-muted">Belum ada room publik. Buat yang pertama.</p>}
      {room.publik.map((r) => (
        <div key={r.kode} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-elevated">
            {r.foto ? <img src={r.foto} alt="" className="h-full w-full object-cover" /> : <Music className="text-muted" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{r.nama}</p>
            <p className="truncate text-xs text-muted">{r.judul || 'Belum memutar lagu'}</p>
            <p className="flex items-center gap-1 truncate text-xs text-muted"><Users className="h-3 w-3" />{r.orang} · host {r.host}</p>
          </div>
          <button onClick={() => void room.gabung(r.kode)} className={`${tombol} shrink-0 text-xs`}>Gabung</button>
        </div>
      ))}

      {buat && (
        <Lembar judul="Buat room" onTutup={() => setBuat(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBuat(false);
              void room.gabung('', { nama: nama.trim() || 'Room santai', publik, bebas });
            }}
            className="space-y-3"
          >
            <input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={40} placeholder="Nama room" aria-label="Nama room" className={isian} />
            <Saklar label="Room publik" ket="Tampil di daftar, siapa saja bisa gabung" nyala={publik} onUbah={setPublik} />
            <Saklar label="Semua boleh atur lagu" ket="Jeda, lewati, dan putar lagu" nyala={bebas} onUbah={setBebas} />
            <button type="submit" className={`${tombol} w-full`}>Buat</button>
          </form>
        </Lembar>
      )}
    </>
  );
}
