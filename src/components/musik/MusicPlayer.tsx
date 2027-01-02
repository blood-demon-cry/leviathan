'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Music, Pause, Play, Plus, Check, Repeat, Repeat1, Search, Shuffle, SkipBack, SkipForward, Timer, X } from 'lucide-react';
import { useLaguSaya } from '@/lib/laguSaya';
import { urlMusik } from '@/lib/urlMusik';

type Lagu = { videoId: string; title: string; thumbnail: string; duration?: string; channel?: string };
type Ulang = 'mati' | 'semua' | 'satu';
type Tab = 'cari' | 'antrean' | 'simpan';
const KUNCI = 'leviathan-musik';
const KUNCI_POSISI = 'leviathan-musik-posisi';
type Posisi = { kanan: boolean; y: number };
const waktu = (d: number) => (Number.isFinite(d) ? `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}` : '0:00');

const VERSI_LAIN = /\b(cover|remix|karaoke|instrumental|sped ?up|slowed|reverb|nightcore|8d|live|reaction|tutorial|full album|playlist|kompilasi|mix)\b/i;
const judulInti = (t: string) => t.toLowerCase().replace(/[([{].*?[)\]}]/g, '').replace(/\b(official|lyrics?|lirik|video|audio|music|mv|hd)\b/g, '').split('|')[0].replace(/[^\p{L}\p{N}]+/gu, '');
const artis = (l: Lagu) => (l.title.includes(' - ') ? l.title.split(' - ')[0] : (l.channel || l.title).replace(/\s*(- topic|vevo|official)\s*$/i, '')).trim();
const detik = (d?: string) => (d || '').split(':').reduce((a, b) => a * 60 + Number(b), 0);
const kocok = (d: Lagu[]) => {
  const h = [...d];
  for (let i = h.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [h[i], h[j]] = [h[j], h[i]];
  }
  return h;
};

export function MusicPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const nomor = useRef(0); // abaikan respons lagu lama kalau user sudah pindah
  const sudahDiisi = useRef(''); // supaya antrean tidak diisi berulang untuk lagu yang sama
  const disiapkan = useRef('');
  const [buka, setBuka] = useState(false);
  const [lagu, setLagu] = useState<Lagu | null>(null);
  const [antrean, setAntrean] = useState<Lagu[]>([]);
  const { simpan, tersimpan, toggleSimpan } = useLaguSaya();
  const [hasil, setHasil] = useState<Lagu[]>([]);
  const [tab, setTab] = useState<Tab>('cari');
  const [q, setQ] = useState('');
  const [main, setMain] = useState(false);
  const [muat, setMuat] = useState(false);
  const [mencari, setMencari] = useState(false);
  const [pesan, setPesan] = useState('');
  const [posisi, setPosisi] = useState(0);
  const [durasi, setDurasi] = useState(0);
  const [ulang, setUlang] = useState<Ulang>('semua');
  const [acak, setAcak] = useState(false);
  const [tidur, setTidur] = useState(0);
  const [siap, setSiap] = useState(false);
  const [letak, setLetak] = useState<Posisi | null>(null);
  const [geser, setGeser] = useState<{ x: number; y: number } | null>(null);
  const [redup, setRedup] = useState(false);
  const sentuh = useRef<{ x: number; y: number; dy: number; kiri: boolean; arah?: 'usap' | 'pindah' } | null>(null);
  const [panel, setPanel] = useState(false);
  const [diRoom, setDiRoom] = useState(false); // true selama tergabung di Room Music
  const geserPanel = useRef(0);
  const [mengisi, setMengisi] = useState(false);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(KUNCI) || '{}');
      setAntrean(d.antrean || []);
      setLagu(d.lagu || null);
      setUlang(d.ulang || 'semua');
      setAcak(!!d.acak);
    } catch {}
    setSiap(true);
  }, []);

  useEffect(() => {
    if (!siap) return;
    try {
      localStorage.setItem(KUNCI, JSON.stringify({ antrean, lagu, ulang, acak }));
    } catch {}
  }, [siap, antrean, lagu, ulang, acak]);

  // Antrean hampir habis: tambah dari radio YouTube Music, cadangannya lagu dari artis yang sama
  useEffect(() => {
    if (!siap || !lagu || (!buka && !main)) return;
    const i = antrean.findIndex((x) => x.videoId === lagu.videoId);
    if (antrean.length - i - 1 > 3 || sudahDiisi.current === lagu.videoId) return;
    sudahDiisi.current = lagu.videoId;
    setMengisi(true);
    const ambil = (param: string): Promise<Lagu[]> => fetch(`/api/musik?${param}`).then((r) => (r.ok ? r.json() : []));
    ambil(`antrean=${lagu.videoId}`)
      .then((j) => (j.length ? j : ambil(`q=${encodeURIComponent(artis(lagu))}`)))
      .then((j: Lagu[]) => setAntrean((lama) => {
        const ada = lama.some((x) => x.videoId === lagu.videoId) ? lama : [lagu, ...lama];
        const judul = new Set(ada.map((x) => judulInti(x.title)));
        const baru = j.filter((x) => {
          const inti = judulInti(x.title);
          if (judul.has(inti) || ada.some((y) => y.videoId === x.videoId) || VERSI_LAIN.test(x.title) || detik(x.duration) > 600) return false;
          judul.add(inti);
          return true;
        });
        return [...ada, ...(acak ? kocok(baru) : baru)].slice(-60);
      }))
      .catch(() => { sudahDiisi.current = ''; })
      .finally(() => setMengisi(false));
  }, [siap, buka, main, lagu, antrean, acak]);

  // Minta server menyiapkan link lagu berikutnya
  function siapkan() {
    const i = antrean.findIndex((x) => x.videoId === lagu?.videoId);
    const b = antrean[i + 1];
    if (!b || disiapkan.current === b.videoId) return;
    disiapkan.current = b.videoId;
    void fetch(`${urlMusik(b)}&siapkan=1`).catch(() => {});
  }

  useEffect(() => {
    try {
      setLetak(JSON.parse(localStorage.getItem(KUNCI_POSISI) || 'null'));
    } catch {}
  }, []);

  // Pegangan memudar 4 detik setelah tidak disentuh, hanya selagi lagu diputar
  useEffect(() => {
    setRedup(false);
    if (!main || panel || buka || geser) return;
    const t = setTimeout(() => setRedup(true), 4000);
    return () => clearTimeout(t);
  }, [main, panel, buka, geser, letak]);

  // Pegangan: usap ke dalam atau ketuk = buka panel, geser naik turun = pindahkan
  const jepit = (n: number, min: number, maks: number) => Math.max(min, Math.min(n, maks));
  function mulaiGeser(e: React.PointerEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    sentuh.current = { x: e.clientX, y: e.clientY, dy: e.clientY - r.top, kiri: r.left < window.innerWidth / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    setRedup(false);
  }
  function sedangGeser(e: React.PointerEvent) {
    const t = sentuh.current;
    if (!t || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (!t.arah) {
      if (Math.hypot(dx, dy) < 8) return;
      t.arah = Math.abs(dx) > Math.abs(dy) ? 'usap' : 'pindah';
    }
    if (t.arah === 'usap') {
      if ((t.kiri ? dx : -dx) > 24) setPanel(true);
      return;
    }
    // Dibatasi supaya tidak menutupi header dan navigasi bawah
    setGeser({ x: e.clientX, y: jepit(e.clientY - t.dy, 72, window.innerHeight - 180) });
  }
  function selesaiGeser() {
    if (!geser) return;
    const baru = { kanan: geser.x > window.innerWidth / 2, y: geser.y };
    setLetak(baru);
    setGeser(null);
    try { localStorage.setItem(KUNCI_POSISI, JSON.stringify(baru)); } catch {}
  }

  useEffect(() => {
    const dengar = (e: Event) => setDiRoom((e as CustomEvent<boolean>).detail);
    window.addEventListener('room-musik', dengar);
    return () => window.removeEventListener('room-musik', dengar);
  }, []);

  // Di Room Music pemutar biasa dijeda supaya suaranya tidak dobel
  useEffect(() => {
    if (diRoom) audio.current?.pause();
  }, [diRoom]);

  // Timer tidur: musik berhenti setelah sekian menit
  useEffect(() => {
    if (!tidur) return;
    const t = setTimeout(() => { audio.current?.pause(); setTidur(0); }, tidur * 60000);
    return () => clearTimeout(t);
  }, [tidur]);

  async function putar(l: Lagu, daftar?: Lagu[]) {
    const a = audio.current!;
    const n = ++nomor.current;
    if (daftar) { setAntrean(daftar); sudahDiisi.current = ''; }
    setLagu(l); setMuat(true); setPesan(''); setPosisi(0); setDurasi(0);
    a.pause();
    // src dipasang dan play() dipanggil langsung, selagi masih dianggap hasil ketukan pengguna
    a.src = urlMusik(l);
    try {
      await a.play();
    } catch (e) {
      if (n !== nomor.current) return;
      const nama = (e as DOMException).name;
      if (nama === 'NotAllowedError') setPesan('Tekan tombol putar untuk mulai');
      else if (nama !== 'AbortError') setPesan('Lagu ini gagal dimuat. Coba lagi atau pilih lagu lain.');
    } finally {
      if (n === nomor.current) setMuat(false);
    }
  }

  function tombolPutar() {
    const a = audio.current!;
    if (!lagu || muat) return;
    if (!a.getAttribute('src') || a.error) void putar(lagu);
    else if (a.paused) void a.play().catch(() => {});
    else a.pause();
  }

  function pindah(arah: 1 | -1, otomatis = false) {
    const a = audio.current!;
    if (arah === -1 && a.currentTime > 3) { a.currentTime = 0; return; }
    const n = antrean.length;
    if (!n) return;
    const i = antrean.findIndex((x) => x.videoId === lagu?.videoId);
    if (otomatis && ulang === 'mati' && i === n - 1) return;
    void putar(antrean[(i + arah + n) % n]);
  }

  // Mode acak mengocok lagu yang belum diputar, jadi urutan di "Berikutnya" tetap sesuai
  function gantiAcak() {
    if (!acak) {
      const i = antrean.findIndex((x) => x.videoId === lagu?.videoId);
      setAntrean([...antrean.slice(0, i + 1), ...kocok(antrean.slice(i + 1))]);
      disiapkan.current = '';
    }
    setAcak(!acak);
  }

  // Lagu saya diputar sebagai playlist; hasil cari memulai antrean baru; Berikutnya tinggal loncat
  function pilih(l: Lagu) {
    if (tab === 'antrean') return void putar(l);
    const d = tab === 'simpan' ? (acak ? [l, ...kocok(simpan.filter((x) => x.videoId !== l.videoId))] : simpan) : [l];
    void putar(l, d);
    setTab('antrean');
  }

  // Kontrol dari notifikasi / layar kunci HP
  useEffect(() => {
    if (!lagu || !('mediaSession' in navigator)) return;
    const m = navigator.mediaSession;
    m.metadata = new MediaMetadata({ title: lagu.title, artist: lagu.channel || 'YouTube', artwork: [{ src: lagu.thumbnail }] });
    m.setActionHandler('play', () => void audio.current?.play());
    m.setActionHandler('pause', () => audio.current?.pause());
    m.setActionHandler('previoustrack', () => pindah(-1));
    m.setActionHandler('nexttrack', () => pindah(1));
  });

  async function cari(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setTab('cari'); setMencari(true); setPesan('');
    try {
      const r = await fetch(`/api/musik?q=${encodeURIComponent(q)}`);
      const j = await r.json();
      if (!r.ok) throw new Error();
      setHasil(j);
      if (!j.length) setPesan('Lagu tidak ditemukan. Coba kata lain.');
    } catch {
      setPesan('Pencarian gagal. Coba lagi sebentar.');
    } finally {
      setMencari(false);
    }
  }

  const posisiAntrean = antrean.findIndex((x) => x.videoId === lagu?.videoId);
  const berikutnya = antrean.slice(posisiAntrean + 1, posisiAntrean + 16);
  const daftar = tab === 'cari' ? hasil : tab === 'antrean' ? berikutnya : simpan;
  const kanan = geser ? geser.x > (typeof window === 'undefined' ? 0 : window.innerWidth / 2) : !!letak?.kanan;
  const top = geser ? `${geser.y}px` : letak ? `min(${letak.y}px, calc(100dvh - 180px))` : '55dvh';
  const ikon = 'grid h-11 w-11 place-items-center rounded-full';

  return (
    <>
      <audio
        ref={audio}
        onPlay={() => setMain(true)}
        onPlaying={siapkan}
        onPause={() => setMain(false)}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          setPosisi(a.currentTime);
          if (a.duration - a.currentTime < 30) siapkan();
        }}
        onDurationChange={(e) => setDurasi(e.currentTarget.duration)}
        onEnded={(e) => {
          if (ulang === 'satu') { e.currentTarget.currentTime = 0; void e.currentTarget.play(); }
          else pindah(1, true);
        }}
        onError={(e) => { if (e.currentTarget.getAttribute('src')) setPesan('Audio terputus. Tekan putar untuk muat ulang.'); }}
      />

      {!buka && !panel && !diRoom && (
        <button
          onClick={(e) => { if (e.detail === 0 || !sentuh.current?.arah) setPanel(true); }}
          onPointerDown={mulaiGeser}
          onPointerMove={sedangGeser}
          onPointerUp={selesaiGeser}
          onPointerCancel={selesaiGeser}
          aria-label="Buka panel musik"
          style={{ top }}
          className={`fixed z-40 flex h-[72px] w-5 touch-none before:absolute before:-inset-x-2 before:inset-y-0 before:content-[''] select-none items-center justify-center gap-0.5 border border-border bg-surface shadow-lg transition-opacity ${kanan ? 'right-0 flex-row-reverse rounded-l-2xl border-r-0' : 'left-0 rounded-r-2xl border-l-0'} ${redup ? 'opacity-30' : ''}`}
        >
          <span className="h-6 w-0.5 rounded-full bg-muted/60" />
          <Music className={`h-3 w-3 text-primary-light ${main ? 'animate-pulse' : ''}`} />
        </button>
      )}

      {!buka && panel && !diRoom && (
        <div className="fixed inset-0 z-40" onClick={() => setPanel(false)}>
          <div
            role="dialog"
            aria-label="Panel musik"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => { geserPanel.current = e.clientX; }}
            onPointerUp={(e) => { if ((kanan ? 1 : -1) * (e.clientX - geserPanel.current) > 40) setPanel(false); }}
            style={{ top: `max(72px, min(${top}, calc(100dvh - 380px)))` }}
            className={`fixed w-64 touch-pan-y select-none border border-border bg-surface p-3 shadow-2xl ${kanan ? 'panel-kanan right-0 rounded-l-2xl border-r-0' : 'panel-kiri left-0 rounded-r-2xl border-l-0'}`}
          >
            <div className="flex items-center gap-2">
              <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-elevated">
                {lagu ? <img src={lagu.thumbnail} alt="" draggable={false} className={`h-full w-full object-cover ${main ? 'animate-[spin_8s_linear_infinite]' : ''}`} /> : <Music className="h-5 w-5 text-muted" />}
              </span>
              <p className="line-clamp-2 text-xs font-semibold">{lagu?.title || 'Putar lagu sambil baca'}</p>
            </div>
            {lagu && (
              <div className="mt-2 flex items-center justify-center gap-6">
                <button onClick={() => pindah(-1)} aria-label="Sebelumnya"><SkipBack className="h-5 w-5" /></button>
                <button onClick={tombolPutar} aria-label={main ? 'Jeda' : 'Putar'} className="grid h-10 w-10 place-items-center rounded-full bg-primary text-white">
                  {muat ? <Loader2 className="h-5 w-5 animate-spin" /> : main ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </button>
                <button onClick={() => pindah(1)} aria-label="Berikutnya"><SkipForward className="h-5 w-5" /></button>
              </div>
            )}
            {pesan && <p className="mt-2 text-center text-[11px] text-muted">{pesan}</p>}
            {!!lagu && !!berikutnya.length && (
              <ul className="mt-2 border-t border-border pt-2">
                {berikutnya.slice(0, 3).map((l) => (
                  <li key={l.videoId}>
                    <button onClick={() => void putar(l)} className="flex w-full items-center gap-2 py-1 text-left">
                      <img src={l.thumbnail} alt="" draggable={false} className="h-8 w-8 shrink-0 rounded-md object-cover" />
                      <span className="truncate text-xs">{l.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button onClick={() => { setPanel(false); setBuka(true); }} className="mt-2 w-full rounded-full bg-surface-elevated py-2 text-xs font-semibold">
              {lagu ? 'Buka pemutar' : 'Cari lagu'}
            </button>
          </div>
        </div>
      )}

      {buka && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={() => setBuka(false)}>
          <div role="dialog" aria-label="Pemutar musik" onClick={(e) => e.stopPropagation()} className="flex h-[85dvh] w-full max-w-md flex-col gap-3 rounded-t-3xl border border-border bg-surface p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-elevated">
                {lagu ? <img src={lagu.thumbnail} alt="" className="h-full w-full object-cover" /> : <Music className="text-muted" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{lagu?.title || 'Belum ada lagu'}</p>
                <p className="truncate text-xs text-muted">{lagu?.channel || 'Cari lagu untuk menemani baca'}</p>
              </div>
              <button onClick={() => setBuka(false)} aria-label="Tutup" className={`${ikon} bg-surface-elevated`}><X className="h-5 w-5" /></button>
            </div>

            <div>
              <input type="range" aria-label="Posisi lagu" min={0} max={durasi || 1} value={posisi} disabled={!durasi}
                onChange={(e) => { audio.current!.currentTime = +e.target.value; setPosisi(+e.target.value); }}
                className="w-full accent-[rgb(var(--primary))]" />
              <div className="flex justify-between text-xs text-muted"><span>{waktu(posisi)}</span><span>{waktu(durasi)}</span></div>
            </div>

            <div className="flex items-center justify-between">
              <button onClick={gantiAcak} aria-label="Acak" aria-pressed={acak} className={`${ikon} ${acak ? 'text-primary-light' : 'text-muted'}`}><Shuffle className="h-5 w-5" /></button>
              <button onClick={() => pindah(-1)} aria-label="Lagu sebelumnya" className={ikon}><SkipBack /></button>
              <button onClick={tombolPutar} aria-label={main ? 'Jeda' : 'Putar'} className="grid h-14 w-14 place-items-center rounded-full bg-primary text-white">
                {muat ? <Loader2 className="animate-spin" /> : main ? <Pause /> : <Play />}
              </button>
              <button onClick={() => pindah(1)} aria-label="Lagu selanjutnya" className={ikon}><SkipForward /></button>
              <button onClick={() => setUlang(ulang === 'mati' ? 'semua' : ulang === 'semua' ? 'satu' : 'mati')} aria-label={`Ulang: ${ulang}`} className={`${ikon} ${ulang === 'mati' ? 'text-muted' : 'text-primary-light'}`}>
                {ulang === 'satu' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
              </button>
            </div>

            <form onSubmit={cari} className="flex items-center gap-2 rounded-xl bg-surface-elevated px-3">
              <Search className="h-4 w-4 text-muted" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul atau penyanyi" className="w-full bg-transparent py-2.5 text-base outline-none" />
              {mencari && <Loader2 className="h-4 w-4 animate-spin" />}
            </form>

            <div className="flex items-center gap-2 text-xs font-medium">
              {([['cari', 'Hasil cari'], ['antrean', 'Berikutnya'], ['simpan', `Lagu saya (${simpan.length})`]] as const).map(([k, label]) => (
                <button key={k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 ${tab === k ? 'bg-primary text-white' : 'bg-surface-elevated text-muted'}`}>{label}</button>
              ))}
              <button onClick={() => setTidur(tidur === 0 ? 15 : tidur === 15 ? 30 : tidur === 30 ? 60 : 0)} aria-label="Timer tidur" className={`ml-auto flex items-center gap-1 ${tidur ? 'text-primary-light' : 'text-muted'}`}>
                <Timer className="h-4 w-4" />{tidur ? `${tidur} mnt` : ''}
              </button>
            </div>

            {pesan && <p role="status" className="text-xs text-amber-400">{pesan}</p>}

            <ul className="min-h-0 flex-1 overflow-y-auto">
              {daftar.map((l) => (
                <li key={l.videoId} className="flex items-center gap-2">
                  <button onClick={() => { pilih(l); }} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left">
                    <img src={l.thumbnail} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                    <span className={`line-clamp-2 flex-1 text-sm ${l.videoId === lagu?.videoId ? 'text-primary-light' : ''}`}>{l.title}</span>
                    <span className="text-xs text-muted">{l.duration}</span>
                  </button>
                  <button onClick={() => toggleSimpan(l)} aria-label={tersimpan(l) ? 'Hapus dari Lagu saya' : 'Simpan ke Lagu saya'} className={`${ikon} text-muted`}>
                    {tersimpan(l) ? <Check className="h-4 w-4 text-primary-light" /> : <Plus className="h-4 w-4" />}
                  </button>
                </li>
              ))}
              {tab === 'antrean' && mengisi && <li className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted" /></li>}
              {!daftar.length && !mencari && !(tab === 'antrean' && mengisi) && (
                <li className="py-8 text-center text-sm text-muted">{tab === 'simpan' ? 'Tekan + pada lagu untuk menyimpannya.' : tab === 'antrean' ? 'Pilih lagu dulu, lagu berikutnya muncul di sini.' : 'Ketik judul lagu lalu tekan enter.'}</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
