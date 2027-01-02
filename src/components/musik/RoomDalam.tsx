'use client';

import { useEffect, useRef, useState } from 'react';
import { Crown, Bookmark, BookmarkCheck, Music, Pause, Play, Plus, Send, Settings2, Share2, SkipForward } from 'lucide-react';
import { KartuProfil } from '@/components/profil/KartuProfil';
import { FramedAvatar } from '@/components/profil/FramedAvatar';
import { Lembar } from '@/components/ui/Lembar';
import { useLaguSaya } from '@/lib/laguSaya';
import { REAKSI, type Anggota } from '@/lib/room';
import { RoomLagu } from './RoomLagu';
import { Saklar } from './RoomLobi';
import type { Room } from './useRoom';

const isian = 'w-full rounded-xl bg-surface-elevated px-3 py-2.5 text-base outline-none';
const kecil = 'rounded-full bg-surface-elevated px-3 py-1.5 text-xs font-semibold';
const waktu = (d: number) => `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`;
const jam = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
type Tab = 'obrolan' | 'peserta' | 'lagu';

/** Isi room: pemutar, reaksi, lalu tab Obrolan / Peserta / Lagu. */
export function RoomDalam({ room }: { room: Room }) {
  const [tab, setTab] = useState<Tab>('obrolan');
  const [setelan, setSetelan] = useState(false);
  const [profil, setProfil] = useState<Anggota | null>(null);
  const [teks, setTeks] = useState('');
  const [tolak, setTolak] = useState('');
  const [info, setInfo] = useState('');
  const daftarChat = useRef<HTMLDivElement>(null);
  const k = room.keadaan;
  const { tersimpan, toggleSimpan } = useLaguSaya();

  useEffect(() => {
    room.lihatChat(tab === 'obrolan');
    return () => room.lihatChat(false);
  }, [tab]);

  const idAkhir = room.pesan[room.pesan.length - 1]?.id;
  useEffect(() => {
    if (tab === 'obrolan') room.lihatChat(true);
    // hanya daftar chat yang digulir, halaman tidak ikut loncat
    const el = daftarChat.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [idAkhir, tab]);

  async function undang() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: room.info.nama, text: `Dengerin bareng, kode ${room.kode}`, url });
      else { await navigator.clipboard.writeText(url); setInfo('Link disalin.'); }
    } catch {} // user menutup menu bagikan
  }

  function kirim(e: React.FormEvent) {
    e.preventDefault();
    const gagal = room.kirimPesan(teks);
    setTolak(gagal);
    if (!gagal) setTeks('');
  }

  const mengetik = [...room.ketik.values()].map((v) => v.nama);
  const orang = (id: string) => room.anggota.find((a) => a.id === id);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{room.info.nama}</h1>
          <p className="text-xs text-muted">Kode <b className="text-text">{room.kode}</b> · {room.info.publik ? 'Publik' : 'Privat'}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => void undang()} className={`${kecil} flex items-center gap-1`}><Share2 className="h-3.5 w-3.5" />Undang</button>
          <button onClick={() => setSetelan(true)} aria-label="Setelan room" className={kecil}><Settings2 className="h-4 w-4" /></button>
          <button onClick={() => room.keluar()} className={`${kecil} text-muted`}>Keluar</button>
        </div>
      </div>
      {info && <p role="status" className="text-xs text-muted">{info}</p>}

      <div className="rounded-2xl border border-border bg-surface p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-elevated">
            {k ? <img src={k.lagu.thumbnail} alt="" className="h-full w-full object-cover" /> : <Music className="text-muted" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-semibold">{k?.lagu.title || 'Belum ada lagu'}</p>
            <p role="status" className="text-xs text-muted">{room.status}</p>
          </div>
          {k && (
            <button onClick={() => toggleSimpan(k.lagu)} aria-label={tersimpan(k.lagu) ? 'Hapus lagu ini dari Lagu saya' : 'Simpan lagu ini'} className="shrink-0 text-primary-light">
              {tersimpan(k.lagu) ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
            </button>
          )}
          {k && room.bolehAtur && (
            <>
              <button onClick={() => room.perintah({ aksi: 'jedaLanjut' })} aria-label={k.jeda === null ? 'Jeda' : 'Lanjut'} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-white">
                {k.jeda === null ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
              <button onClick={() => room.perintah({ aksi: 'lewati' })} aria-label="Berikutnya" className="shrink-0"><SkipForward /></button>
            </>
          )}
        </div>
        {room.tertahan && (
          <button onClick={room.nyalakan} className="mt-3 w-full rounded-full bg-primary py-2 text-sm font-semibold text-white">Nyalakan suara</button>
        )}
        {!k && (
          <button onClick={() => setTab('lagu')} className="mt-3 flex w-full items-center justify-center gap-1 rounded-full bg-primary py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" />Tambah lagu</button>
        )}
        {k && (
          <>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-elevated">
              <div className="h-full bg-primary" style={{ width: `${room.durasi ? (room.posisi / room.durasi) * 100 : 0}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[0.6875rem] text-muted"><span>{waktu(room.posisi)}</span><span>{waktu(room.durasi)}</span></div>
          </>
        )}
      </div>

      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-28 z-30 mx-auto h-0 max-w-md">
        {room.melayang.map((r) => <span key={r.id} className="naik absolute bottom-0 text-3xl" style={{ left: `${r.x}%` }}>{r.emoji}</span>)}
      </div>

      <div className="flex justify-between rounded-full border border-border bg-surface px-3 py-1">
        {REAKSI.map((e) => (
          <button key={e} onClick={() => room.reaksi(e)} aria-label={`Reaksi ${e}`} className="px-2 py-1 text-xl active:scale-125">{e}</button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-full border border-border bg-surface p-1">
        {([['obrolan', `Obrolan${room.belumBaca ? ` (${room.belumBaca})` : ''}`], ['peserta', `Peserta (${room.anggota.length})`], ['lagu', `Lagu (${room.antrean.length})`]] as const).map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)} className={`rounded-full py-2 text-xs font-semibold ${tab === id ? 'bg-primary text-white' : 'text-muted'}`}>{label}</button>
        ))}
      </div>

      {tab === 'obrolan' && (
        <>
          <div ref={daftarChat} className="h-[calc(100dvh-34rem)] min-h-36 space-y-2 overflow-y-auto rounded-2xl border border-border bg-surface p-3">
            {!room.pesan.length && <p className="py-8 text-center text-sm text-muted">Belum ada pesan. Sapa teman dengerinmu.</p>}
            {room.pesan.map((p) => {
              const a = orang(p.dari);
              return (
                <div key={p.id} className="flex items-start gap-2">
                  <button onClick={() => a && setProfil(a)} aria-label={`Profil ${p.nama}`} className="shrink-0">
                    <FramedAvatar url={a?.foto ?? null} name={p.nama} frame={a?.frame ?? 'none'} still className="h-9 w-9" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-xs">
                      <span className="truncate font-bold text-primary-light">{p.nama}</span>
                      {p.dari === room.host?.id && <Crown className="h-3 w-3 shrink-0 text-amber-400" aria-label="Host" />}
                      <span className="shrink-0 text-muted">{jam(p.pada)}</span>
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">{p.teks}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="h-4 truncate text-xs text-muted">{tolak || (mengetik.length ? `${mengetik.join(', ')} sedang mengetik…` : '')}</p>
          <form onSubmit={kirim} className="flex gap-2">
            <input value={teks} onChange={(e) => { setTeks(e.target.value); if (e.target.value.trim()) room.sedangMengetik(); }} maxLength={300} placeholder="Tulis pesan ke room…" aria-label="Pesan" className={isian} />
            <button type="submit" aria-label="Kirim" className="grid w-12 shrink-0 place-items-center rounded-xl bg-primary text-white"><Send className="h-4 w-4" /></button>
          </form>
        </>
      )}

      {tab === 'peserta' && (
        <ul className="space-y-2">
          {room.anggota.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
              <button onClick={() => setProfil(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <FramedAvatar url={a.foto} name={a.nama} frame={a.frame} still className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-sm font-semibold">
                    <span className="truncate">{a.nama}{a.id === room.aku ? ' (kamu)' : ''}</span>
                    {a.id === room.host?.id && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />}
                  </span>
                  <span className="block text-xs text-muted">{a.id === room.host?.id ? 'Host room' : 'Pendengar'} · {a.ping} ms</span>
                </span>
              </button>
              <span className={`shrink-0 text-xs ${a.memuat ? 'text-amber-400' : 'text-emerald-400'}`}>{a.memuat ? 'Memuat' : 'Sinkron'}</span>
              {room.hostSaya && a.id !== room.aku && (
                <button onClick={() => { if (confirm(`Jadikan ${a.nama} host? Kamu jadi pendengar biasa.`)) room.serahkan(a.id); }} className={`${kecil} shrink-0`}>Jadikan host</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === 'lagu' && <RoomLagu room={room} />}

      {setelan && (
        <Lembar judul="Setelan room" onTutup={() => setSetelan(false)}>
          <div className="space-y-4">
            {room.hostSaya && (
              <>
                <Saklar label="Room publik" ket="Tampil di daftar room" nyala={room.info.publik} onUbah={(publik) => room.aturRoom({ publik })} />
                <Saklar label="Semua boleh atur lagu" ket="Jeda, lewati, dan putar lagu" nyala={room.info.bebas} onUbah={(bebas) => room.aturRoom({ bebas })} />
              </>
            )}
            <div>
              <p className="text-sm font-semibold">Koreksi suara di HP ini</p>
              <p className="text-xs text-muted">Pakai kalau suaramu telat atau kecepetan, misalnya lewat Bluetooth.</p>
              <div className="mt-2 flex items-center justify-center gap-3 text-xs">
                <button onClick={() => room.aturGeser(room.geser - 50)} className={kecil}>Lebih lambat</button>
                <span>{room.geser} md</span>
                <button onClick={() => room.aturGeser(room.geser + 50)} className={kecil}>Lebih cepat</button>
              </div>
            </div>
            {room.hostSaya && (
              <button onClick={() => { if (confirm('Tutup room? Semua pendengar akan dikeluarkan.')) room.tutupRoom(); }} className="w-full rounded-full border border-rose-400/50 py-2 text-sm font-semibold text-rose-300">Tutup room</button>
            )}
          </div>
        </Lembar>
      )}

      {profil && (
        <Lembar judul="Profil" onTutup={() => setProfil(null)}>
          <KartuProfil key={profil.uid} id={profil.uid} onMention={(u) => { setTeks((t) => `${t}@${u} `); setProfil(null); setTab('obrolan'); }} />
        </Lembar>
      )}
    </>
  );
}
