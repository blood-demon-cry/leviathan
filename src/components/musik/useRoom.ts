'use client';

import { useEffect, useReducer, useRef } from 'react';
import type { RealtimeChannel, User } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import {
  hostDari, namaTampil, MAKS_ANTREAN, MAKS_PESAN, REAKSI, TAUTAN,
  type Anggota, type InfoRoom, type Keadaan, type Lagu, type Pesan, type RoomPublik,
} from '@/lib/room';
import { urlMusik } from '@/lib/urlMusik';

type Perintah =
  | { aksi: 'putar' | 'tambah'; lagu: Lagu }
  | { aksi: 'hapus'; id: string }
  | { aksi: 'jedaLanjut' | 'lewati' };

const awal = () => ({
  masuk: false,
  kode: '',
  aku: '',
  status: '',
  anggota: [] as Anggota[],
  keadaan: null as Keadaan | null,
  antrean: [] as Lagu[],
  info: { nama: 'Room', publik: false, bebas: false } as InfoRoom,
  pesan: [] as Pesan[],
  ketik: new Map<string, { nama: string; sampai: number }>(),
  melayang: [] as { id: string; emoji: string; x: number }[],
  belumBaca: 0,
  geser: 0, // koreksi manual (md), untuk Bluetooth
  tertahan: false, // browser menahan suara sampai ada ketukan
});

/**
 * Mesin Room Music. Host memegang keadaan (lagu, antrean, setelan) dan menyiarkannya;
 * anggota lain hanya mengirim perintah. Handler Supabase dipasang sekali saat gabung,
 * jadi semua data dibaca dari ref, bukan dari state.
 */
export function useRoom(user: User | null, diRoom: boolean) {
  const [, segar] = useReducer((n: number) => n + 1, 0);
  const d = useRef(awal());
  const kanal = useRef<RealtimeChannel | null>(null);
  const saya = useRef<Omit<Anggota, 'id'> | null>(null);
  const lepas = useRef<Promise<unknown>>(Promise.resolve()); // removeChannel yang belum selesai
  const audio = useRef<HTMLAudioElement | null>(null);
  const terpasang = useRef(''); // videoId yang sedang dimuat di <audio>
  const menunggu = useRef(false);
  const lompatTerakhir = useRef(0);
  const disiapkan = useRef('');
  const selisihJam = useRef(0);
  const giliran = useRef(0);
  const pilihan = useRef(0);
  const sudah = useRef(new Set<string>());
  const terakhir = useRef({ chat: 0, ketik: 0, reaksi: 0 });
  const chatTerbuka = useRef(true);

  // Daftar room publik
  const lobi = useRef<RealtimeChannel | null>(null);
  const lobiSiap = useRef(false);
  const lobiIsi = useRef('');
  const publik = useRef<RoomPublik[]>([]);

  const jamServer = () => Date.now() + selisihJam.current;
  const host = () => hostDari(d.current.anggota);
  const akuHost = () => !!d.current.aku && host()?.id === d.current.aku;
  const bolehAtur = () => akuHost() || d.current.info.bebas;
  const ubah = (x: Partial<ReturnType<typeof awal>>) => { Object.assign(d.current, x); segar(); };
  const kirim = (event: string, payload: object) => void kanal.current?.send({ type: 'broadcast', event, payload });

  async function samakanJam() {
    let terbaik = Infinity;
    for (let i = 0; i < 3; i++) {
      const a = Date.now();
      const { t } = await (await fetch('/api/waktu', { cache: 'no-store' })).json();
      const b = Date.now();
      if (b - a < terbaik) { terbaik = b - a; selisihJam.current = t - (a + b) / 2; }
    }
    return terbaik;
  }

  // ---------- suara ----------
  // Lagu dialirkan lewat <audio>, sama seperti pemutar biasa: tidak perlu mengunduh seluruh file dulu.
  function tandaiMemuat(memuat: boolean) {
    const s = saya.current;
    if (!s || s.memuat === memuat) return;
    s.memuat = memuat;
    void kanal.current?.track(s);
  }

  function muat(l: Lagu) {
    const id = l.videoId;
    const a = audio.current!;
    if (terpasang.current !== id || a.error) {
      terpasang.current = id;
      a.src = urlMusik(l);
      a.load();
    }
    if (a.readyState >= 3) return Promise.resolve();
    return new Promise<void>((ok, gagal) => {
      const beres = (berhasil: boolean) => {
        clearTimeout(t);
        a.removeEventListener('canplay', ya);
        a.removeEventListener('error', tidak);
        if (berhasil) ok(); else gagal(new Error());
      };
      const ya = () => beres(true);
      const tidak = () => beres(false);
      const t = setTimeout(tidak, 45000);
      a.addEventListener('canplay', ya);
      a.addEventListener('error', tidak);
    });
  }

  // Alasan dari server, supaya kegagalan tidak cuma "gagal dimuat"
  async function sebab(l: Lagu) {
    try {
      const r = await fetch(urlMusik(l), { headers: { Range: 'bytes=0-1' } });
      if (r.ok) { await r.body?.cancel(); return ''; }
      const j = await r.json();
      return ` (${String(j.detail || j.error || r.status).slice(0, 80)})`;
    } catch {
      return '';
    }
  }

  function henti() {
    audio.current?.pause();
  }

  // Posisi yang seharusnya terdengar sekarang (detik)
  const target = (k: Keadaan) => (jamServer() - k.mulai + d.current.geser) / 1000;

  function lompat(ke: number) {
    const a = audio.current!;
    lompatTerakhir.current = Date.now();
    a.playbackRate = 1;
    a.currentTime = Math.max(0, ke);
  }

  async function selaraskan(k: Keadaan) {
    const n = ++giliran.current;
    if (k.jeda !== null) { henti(); ubah({ status: 'Dijeda' }); return; }
    menunggu.current = true;
    try {
      if (terpasang.current !== k.lagu.videoId) { henti(); tandaiMemuat(true); ubah({ status: 'Memuat lagu…' }); }
      await muat(k.lagu);
      const a = audio.current;
      if (n !== giliran.current || !a) return;
      tandaiMemuat(false);
      // Aba-aba mulai masih di depan: tunggu dulu
      if (target(k) < 0) {
        a.pause();
        if (a.currentTime) lompat(0);
        await new Promise((ok) => setTimeout(ok, -target(k) * 1000));
        if (n !== giliran.current) return;
      }
      const pos = target(k);
      if (Number.isFinite(a.duration) && pos >= a.duration) { selesai(); return; }
      if (Math.abs(a.currentTime - pos) > 0.35) lompat(pos);
      await a.play();
      if (n === giliran.current) ubah({ status: 'Diputar bareng', tertahan: false });
    } catch (e) {
      if (n !== giliran.current) return;
      tandaiMemuat(false);
      if ((e as Error).name === 'NotAllowedError') ubah({ status: 'Suara ditahan browser', tertahan: true });
      else {
        ubah({ status: 'Lagu gagal dimuat' });
        const alasan = await sebab(k.lagu);
        if (n === giliran.current) ubah({ status: `Lagu gagal dimuat${alasan}` });
      }
    } finally {
      if (n === giliran.current) menunggu.current = false;
    }
  }

  // Tiap detik: selisih kecil dikejar lewat kecepatan putar, selisih besar dilompati
  function koreksi() {
    const a = audio.current;
    const k = d.current.keadaan;
    if (!a || !k || k.jeda !== null || menunggu.current || d.current.tertahan || terpasang.current !== k.lagu.videoId) return;
    if (a.ended || a.error || a.seeking) return;
    if (a.paused) { void selaraskan(k); return; } // terhenti, misalnya ada telepon
    const beda = target(k) - a.currentTime;
    if (Math.abs(beda) > 0.6) {
      // jeda antar lompatan supaya koneksi lambat tidak terus-terusan melompat
      if (Date.now() - lompatTerakhir.current > 5000) lompat(target(k));
    } else a.playbackRate = Math.abs(beda) > 0.08 ? 1 + Math.sign(beda) * 0.05 : 1;
  }

  // Tombol "Nyalakan suara" kalau browser menahan autoplay
  function nyalakan() {
    ubah({ tertahan: false });
    if (d.current.keadaan) void selaraskan(d.current.keadaan);
  }

  // ---------- hanya dijalankan host ----------
  function siarkan() {
    const { aku, keadaan, antrean, info } = d.current;
    kirim('keadaan', { dari: aku, keadaan, antrean, info });
  }

  function atur(k: Keadaan) {
    ubah({ keadaan: k });
    siarkan();
    void selaraskan(k);
  }

  // Host memuat dulu, baru memberi aba-aba mulai 2 detik lagi
  async function mainkan(l: Lagu) {
    const n = ++pilihan.current;
    sudah.current.add(l.videoId);
    giliran.current++;
    henti();
    ubah({ status: 'Memuat lagu…' });
    try {
      await muat(l);
      if (n !== pilihan.current || !audio.current) return;
      atur({ lagu: l, mulai: jamServer() + 2000, jeda: null });
    } catch {
      if (n !== pilihan.current) return;
      ubah({ status: 'Lagu gagal dimuat, pilih yang lain' });
      const alasan = await sebab(l);
      if (n === pilihan.current) ubah({ status: `Lagu gagal dimuat, pilih yang lain${alasan}` });
    }
  }

  // Link lagu antrean berikutnya diminta lebih awal (bagian paling lama: konversi di API)
  function siapkanBerikutnya() {
    const l = d.current.antrean[0];
    if (!l || disiapkan.current === l.videoId) return;
    disiapkan.current = l.videoId;
    void fetch(`${urlMusik(l)}&siapkan=1`).catch(() => {});
  }

  // Antrean dulu, kalau kosong lanjut dari radio YouTube Music
  async function lanjutkan() {
    const [pertama, ...sisa] = d.current.antrean;
    if (pertama) {
      ubah({ antrean: sisa });
      siarkan();
      return mainkan(pertama);
    }
    const k = d.current.keadaan;
    if (!k) return;
    const n = pilihan.current;
    const saran: Lagu[] = await fetch(`/api/musik?antrean=${k.lagu.videoId}`).then((r) => r.json()).catch(() => []);
    if (n !== pilihan.current || !audio.current) return; // sementara itu sudah dipilih lagu lain
    const l = saran.find((x) => !sudah.current.has(x.videoId));
    if (l) await mainkan(l);
    else ubah({ status: 'Tidak ada lagu berikutnya, tambahkan lagu' });
  }

  function selesai() {
    henti();
    if (akuHost()) void lanjutkan();
  }

  function jalankan(p: Perintah) {
    const { keadaan: k, antrean } = d.current;
    if (p.aksi === 'putar') void mainkan(p.lagu);
    else if (p.aksi === 'lewati') void lanjutkan();
    else if (p.aksi === 'jedaLanjut' && k) {
      atur(k.jeda === null
        ? { ...k, jeda: Math.max(0, (jamServer() - k.mulai) / 1000) }
        : { ...k, jeda: null, mulai: jamServer() + 800 - k.jeda * 1000 });
    } else if (p.aksi === 'tambah') {
      if (!k) { void mainkan(p.lagu); return; } // belum ada lagu: langsung putar
      if (antrean.length >= MAKS_ANTREAN || antrean.some((x) => x.videoId === p.lagu.videoId)) return;
      ubah({ antrean: [...antrean, p.lagu] });
      siarkan();
    } else if (p.aksi === 'hapus') {
      ubah({ antrean: antrean.filter((x) => x.videoId !== p.id) });
      siarkan();
    }
  }

  // ---------- aksi dari layar ----------
  function perintah(p: Perintah) {
    // "tambah" boleh semua orang, sisanya ikut setelan room
    if (p.aksi !== 'tambah' && !bolehAtur()) return;
    if (akuHost()) jalankan(p);
    else kirim('perintah', { ...p, dari: d.current.aku });
  }

  function catat(p: Pesan) {
    if (d.current.pesan.some((x) => x.id === p.id)) return;
    const pesan = [...d.current.pesan, p].sort((a, b) => a.pada - b.pada).slice(-MAKS_PESAN);
    ubah({ pesan, belumBaca: p.dari === d.current.aku || (chatTerbuka.current && location.pathname === '/room') ? 0 : d.current.belumBaca + 1 });
  }

  function kirimPesan(mentah: string): string {
    const teks = mentah.trim().slice(0, 300);
    const s = saya.current;
    if (!teks || !s) return '';
    if (TAUTAN.test(teks)) return 'Tautan tidak boleh dikirim di chat.';
    if (Date.now() - terakhir.current.chat < 1500) return 'Pelan-pelan, tunggu sebentar.';
    terakhir.current.chat = Date.now();
    const p = { id: crypto.randomUUID(), dari: d.current.aku, nama: s.nama, teks, pada: jamServer() };
    catat(p);
    kirim('chat', p);
    return '';
  }

  function sedangMengetik() {
    if (!saya.current || Date.now() - terakhir.current.ketik < 2000) return;
    terakhir.current.ketik = Date.now();
    kirim('ketik', { dari: d.current.aku, nama: saya.current.nama });
  }

  function munculkan(emoji: string) {
    if (!REAKSI.includes(emoji)) return;
    const id = crypto.randomUUID();
    ubah({ melayang: [...d.current.melayang.slice(-14), { id, emoji, x: 10 + Math.random() * 80 }] });
    setTimeout(() => ubah({ melayang: d.current.melayang.filter((r) => r.id !== id) }), 2200);
  }

  function reaksi(emoji: string) {
    if (Date.now() - terakhir.current.reaksi < 400) return;
    terakhir.current.reaksi = Date.now();
    munculkan(emoji);
    kirim('reaksi', { emoji });
  }

  function lihatChat(terbuka: boolean) {
    chatTerbuka.current = terbuka;
    if (terbuka && d.current.belumBaca) ubah({ belumBaca: 0 });
  }

  function aturGeser(geser: number) {
    ubah({ geser });
    const k = d.current.keadaan;
    if (k && k.jeda === null && !menunggu.current && terpasang.current === k.lagu.videoId) lompat(target(k));
  }

  function aturRoom(x: Partial<InfoRoom>) {
    if (!akuHost()) return;
    ubah({ info: { ...d.current.info, ...x } });
    siarkan();
  }

  function serahkan(id: string) {
    if (akuHost()) kirim('serah', { dari: d.current.aku, ke: id, tahta: jamServer() });
  }

  function tutupRoom() {
    if (!akuHost()) return;
    kirim('tutup', { dari: d.current.aku });
    keluar('Room ditutup.');
  }

  // ---------- masuk & keluar ----------
  async function gabung(kodeMasuk: string, baru?: InfoRoom) {
    const supabase = getSupabaseBrowserClient();
    const kode = baru ? Math.random().toString(36).slice(2, 8).toUpperCase() : kodeMasuk.trim().toUpperCase();
    if (!supabase || !user || !kode || kanal.current || saya.current) return;
    // <audio> dibuka dari ketukan pengguna, supaya nanti boleh berbunyi sendiri
    const a = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
    a.preload = 'auto';
    void a.play().catch(() => {});
    a.onended = () => { if (terpasang.current === d.current.keadaan?.lagu.videoId) selesai(); };
    audio.current = a;
    terpasang.current = '';
    const aku = crypto.randomUUID(); // per tab, jadi dua tab di satu HP tetap dihitung dua orang
    const s: Omit<Anggota, 'id'> = { uid: user.id, nama: '', foto: null, frame: 'none', sejak: 0, pembuat: !!baru, tahta: 0, memuat: false, ping: 0 };
    saya.current = s;
    ubah({ ...awal(), aku, status: 'Menyambung…', ...(baru ? { info: baru } : {}) });

    const [ping, profil] = await Promise.all([
      samakanJam().catch(() => 0),
      supabase.from('profiles').select('username, display_name, avatar_url, frame').eq('id', user.id).maybeSingle().then((r) => r.data),
    ]);
    await lepas.current;
    if (saya.current !== s) return; // dibatalkan selagi menunggu
    Object.assign(s, {
      nama: namaTampil(profil, user.user_metadata, user.email),
      foto: profil?.avatar_url ?? null,
      frame: profil?.frame ?? 'none',
      sejak: jamServer(),
      ping: Number.isFinite(ping) ? Math.round(ping) : 0,
    });

    const ch = supabase.channel(`room-musik:${kode}`, { config: { presence: { key: aku } } });
    kanal.current = ch;
    const dariHost = (x: string) => !host() || host()!.id === x;

    ch.on('presence', { event: 'sync' }, () => {
      const anggota = Object.entries(ch.presenceState()).map(([id, v]) => ({ ...(v[v.length - 1] as unknown as Anggota), id }));
      ubah({ anggota });
    })
      .on('presence', { event: 'join' }, ({ key }) => {
        if (!akuHost() || key === aku) return;
        siarkan();
        kirim('riwayat', { ke: key, pesan: d.current.pesan });
      })
      .on('broadcast', { event: 'keadaan' }, ({ payload }) => {
        if (akuHost() || !dariHost(payload.dari)) return;
        ubah({ keadaan: payload.keadaan, antrean: payload.antrean, info: payload.info });
        if (payload.keadaan) void selaraskan(payload.keadaan);
      })
      .on('broadcast', { event: 'perintah' }, ({ payload }) => {
        if (akuHost() && (payload.aksi === 'tambah' || d.current.info.bebas)) jalankan(payload as Perintah);
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        d.current.ketik.delete(payload.dari);
        if (!TAUTAN.test(payload.teks)) catat({ ...payload, teks: String(payload.teks).slice(0, 300) } as Pesan);
      })
      .on('broadcast', { event: 'riwayat' }, ({ payload }) => {
        if (payload.ke === aku) (payload.pesan as Pesan[]).forEach(catat);
      })
      .on('broadcast', { event: 'ketik' }, ({ payload }) => {
        d.current.ketik.set(payload.dari, { nama: payload.nama, sampai: Date.now() + 3000 });
        segar();
      })
      .on('broadcast', { event: 'reaksi' }, ({ payload }) => munculkan(payload.emoji))
      .on('broadcast', { event: 'serah' }, ({ payload }) => {
        if (payload.ke !== aku || !dariHost(payload.dari)) return;
        s.tahta = payload.tahta;
        void ch.track(s);
        ubah({ status: 'Kamu sekarang host' });
      })
      .on('broadcast', { event: 'tutup' }, ({ payload }) => {
        if (dariHost(payload.dari)) keluar('Room ditutup oleh host.');
      })
      .subscribe((st) => {
        if (st === 'SUBSCRIBED') {
          void ch.track(s);
          const ulang = d.current.masuk; // tersambung lagi setelah jaringan putus
          ubah({ masuk: true, kode, ...(ulang ? {} : { status: baru ? 'Room dibuat. Tambahkan lagu untuk mulai.' : 'Menunggu host…' }) });
          history.replaceState(null, '', `/room?k=${kode}`);
          // Kode salah / room sudah kosong: jangan diam-diam jadi room baru
          if (!baru && !ulang) setTimeout(() => {
            if (kanal.current === ch && d.current.anggota.every((a) => a.id === aku)) keluar('Room tidak ditemukan atau sudah kosong.');
          }, 3500);
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
          // Sudah di dalam: klien menyambung ulang sendiri. Belum masuk: lepas supaya bisa dicoba lagi.
          if (d.current.masuk) ubah({ status: 'Koneksi terputus, menyambung lagi…' });
          else if (kanal.current === ch) keluar('Gagal tersambung, coba lagi.');
        }
      });
  }

  function keluar(status = '') {
    giliran.current++;
    pilihan.current++;
    henti();
    if (kanal.current) lepas.current = getSupabaseBrowserClient()!.removeChannel(kanal.current);
    kanal.current = null;
    saya.current = null;
    if (audio.current) {
      audio.current.onended = null;
      audio.current.removeAttribute('src');
      audio.current.load();
    }
    audio.current = null;
    terpasang.current = '';
    disiapkan.current = '';
    menunggu.current = false;
    sudah.current.clear();
    ubah({ ...awal(), status });
    if (location.pathname === '/room') history.replaceState(null, '', '/room');
  }

  // Tiap detik: progres lagu & indikator mengetik. Tiap 4 detik: host menyiarkan, semua mengecek selisih.
  const masuk = d.current.masuk;
  useEffect(() => {
    if (!masuk) return;
    let n = 0;
    const t = setInterval(() => {
      const x = d.current;
      for (const [k, v] of x.ketik) if (v.sampai < Date.now()) x.ketik.delete(k);
      koreksi();
      siapkanBerikutnya();
      if (++n % 4 === 0 && akuHost()) siarkan();
      segar();
    }, 1000);
    return () => clearInterval(t);
  }, [masuk]);

  // Kanal daftar room publik: dibaca saat di halaman Room, diisi oleh host room publik
  const perluLobi = !!user && (diRoom || masuk);
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !perluLobi) return;
    let batal = false;
    let ch: RealtimeChannel | null = null;
    void lepas.current.then(() => {
      if (batal) return;
      ch = supabase.channel('room-musik-lobi', { config: { presence: { key: crypto.randomUUID() } } });
      lobi.current = ch;
      ch.on('presence', { event: 'sync' }, () => {
        const semua = Object.values(ch!.presenceState()).map((v) => v[v.length - 1] as unknown as RoomPublik);
        publik.current = [...new Map(semua.filter((r) => r.kode).map((r) => [r.kode, r])).values()].sort((a, b) => b.orang - a.orang);
        segar();
      }).subscribe((s) => { lobiSiap.current = s === 'SUBSCRIBED'; });
    });
    const t = setInterval(() => {
      if (!lobiSiap.current || !lobi.current) return;
      const x = d.current;
      const isi = x.masuk && akuHost() && x.info.publik
        ? JSON.stringify({ kode: x.kode, nama: x.info.nama, host: saya.current!.nama, judul: x.keadaan?.lagu.title || '', foto: x.keadaan?.lagu.thumbnail || '', orang: x.anggota.length })
        : '';
      if (isi === lobiIsi.current) return;
      lobiIsi.current = isi;
      void (isi ? lobi.current.track(JSON.parse(isi)) : lobi.current.untrack());
    }, 1000);
    return () => {
      batal = true;
      clearInterval(t);
      lobiSiap.current = false;
      lobiIsi.current = '';
      lobi.current = null;
      publik.current = [];
      if (ch) lepas.current = supabase.removeChannel(ch);
    };
  }, [perluLobi]);

  useEffect(() => () => keluar(), []);

  const x = d.current;
  const a = audio.current;
  const teksDurasi = String(x.keadaan?.lagu.duration || '').split(':').reduce((t, y) => t * 60 + Number(y), 0) || 0;
  const durasi = a && Number.isFinite(a.duration) && terpasang.current === x.keadaan?.lagu.videoId ? a.duration : teksDurasi;
  return {
    ...x,
    durasi,
    nyalakan,
    publik: publik.current,
    host: host(),
    hostSaya: akuHost(),
    bolehAtur: bolehAtur(),
    posisi: x.keadaan ? Math.min(durasi, x.keadaan.jeda ?? Math.max(0, (jamServer() - x.keadaan.mulai) / 1000)) : 0,
    gabung, keluar, tutupRoom, perintah, kirimPesan, sedangMengetik, reaksi, lihatChat, aturGeser, aturRoom, serahkan,
  };
}

export type Room = ReturnType<typeof useRoom>;
