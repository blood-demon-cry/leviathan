'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Activity, AtSign, Ban, BellOff, BookOpen, Calendar, Clock, Hourglass, Copy, Ellipsis, EyeOff, Flag, Grid2x2, Heart, KeyRound, MessageCircle, MessageSquare, MessagesSquare, Palette, Pencil, Share2, Trophy, UserCheck, Users } from 'lucide-react';
import { FramedAvatar } from './FramedAvatar';
import { ProfileBanner } from './ProfileBanner';
import { Lencana } from './Lencana';
import { Lembar } from '@/components/ui/Lembar';
import { CommentBody } from '@/components/comments/CommentBody';
import { SampulKomik, TautanKomik } from '@/components/komik/TautanKomik';
import { dibuang } from '@/lib/blacklist';
import { sinkronKoleksi } from '@/lib/cloudBackup';
import { RANKS, rankOf } from '@/lib/qi';
import { SERVERS } from '@/lib/servers';
import { getBookmarks, getHistory } from '@/lib/storage';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { buildChapterHref, buildDetailHref } from '@/lib/utils';
import type { ComicCardItem } from '@/types/comic';

interface Profil {
  id: string; username: string; display_name: string | null; avatar_url: string | null; banner_url: string | null;
  frame: string; role: string; bio: string | null; created_at: string;
  qi: number; bab: number; peringkat: number | null; komentar: number; pesan: number; pengikut: number; mengikuti: number;
  // hanya ada kalau supabase/profil.sql sudah dijalankan
  nomor?: number; online?: boolean; reaksi?: number; postingan?: number; koleksi_publik?: boolean; detik_baca?: number;
}
type Orang = { id: string; username: string; display_name: string | null; avatar_url: string | null; frame: string };
type Tab = 'Postingan' | 'Komentar' | 'Koleksi' | 'Aktivitas' | 'Pengikut' | 'Mengikuti';
type Baris = { id: string; kepala: string; isi: string; href: string; waktu: string };
type Komik = { source: string; slug: string; judul: string; cover: string };
type Komunitas = { online: number; aktif: number; komentar_hari_ini: number; anggota: number; komentar: number };

const angka = (n: number) => n.toLocaleString('id-ID', { notation: n >= 10000 ? 'compact' : 'standard' });
const tanggal = (t: string) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const TOMBOL = 'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold';
const GARIS = `${TOMBOL} border-border bg-surface text-text`;
const UTAMA = `${TOMBOL} border-primary bg-primary text-white`;
const lamaBaca = (detik: number) => {
  const menit = Math.floor(detik / 60);
  return menit < 60 ? `${menit} mnt` : `${Math.floor(menit / 60)} j ${menit % 60} mnt`;
};
const umurAkun = (sejak: string) => {
  const hari = Math.max(0, Math.floor((Date.now() - new Date(sejak).getTime()) / 86_400_000));
  if (!hari) return 'Hari ini';
  if (hari < 30) return `${hari} hari`;
  return hari < 365 ? `${Math.floor(hari / 30)} bulan` : `${Math.floor(hari / 365)} tahun`;
};
type Jenis = 'bisu' | 'blokir';
type Sekat = { target: string; jenis: Jenis; profiles: { username: string } };
const KOTAK = 'rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text';

export function ProfilLengkap({ id }: { id: string }) {
  const { user, ready } = useSession();
  const saya = user?.id === id;
  const [p, setP] = useState<Profil | null>(null);
  const [status, setStatus] = useState('Memuat profil…');
  const [pesan, setPesan] = useState('');
  const [diikuti, setDiikuti] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tab, setTab] = useState<Tab>('Postingan');
  const [panel, setPanel] = useState<'menu' | 'lapor' | 'sandi' | 'blokir' | 'sekat' | null>(null);
  const [sekat, setSekat] = useState<Sekat[]>([]);
  const [komunitas, setKomunitas] = useState<Komunitas | null>(null);
  const [versi, setVersi] = useState(0);

  const muat = useCallback(async () => {
    const db = getSupabaseBrowserClient();
    if (!db) return setStatus('Profil belum tersedia.');
    let { data, error } = await db.rpc('profil_lengkap', { p_id: id });
    if (error) ({ data, error } = await db.rpc('profil_publik', { p_id: id }));
    if (error || !data) return setStatus(error ? 'Profil gagal dimuat. Periksa koneksi, lalu muat ulang.' : 'Profil tidak ditemukan.');
    setP(data as Profil);
    if (user && user.id !== id) {
      const f = await db.from('follows').select('followed_id').eq('follower_id', user.id).eq('followed_id', id).maybeSingle();
      setDiikuti(!!f.data);
    }
  }, [id, user]);
  useEffect(() => { muat(); }, [muat]);

  // Daftar bisu/blokir milik akun yang sedang masuk
  const muatSekat = useCallback(async () => {
    const db = getSupabaseBrowserClient();
    if (!db || !user) return setSekat([]);
    const { data } = await db.from('sekat').select('target, jenis, profiles!sekat_target_fkey(username)').eq('pemilik', user.id);
    setSekat((data ?? []) as unknown as Sekat[]);
  }, [user]);
  useEffect(() => { muatSekat(); }, [muatSekat]);

  useEffect(() => {
    if (!saya) return;
    getSupabaseBrowserClient()?.rpc('statistik_komunitas').then(({ data }) => setKomunitas(data as Komunitas | null));
  }, [saya]);

  if (!p || !ready) return <p className="py-10 text-center text-sm text-muted">{status}</p>;

  const db = getSupabaseBrowserClient()!;
  const nama = p.display_name || p.username;
  const admin = p.role === 'admin' || p.role === 'super_admin';
  const rank = rankOf(p.qi);
  const level = RANKS.indexOf(rank) + 1;
  const next = RANKS.find((r) => r.min > p.qi);
  const persen = next ? ((p.qi - rank.min) / (next.min - rank.min)) * 100 : 100;

  const ikuti = async () => {
    if (!user) return setPesan('Masuk dulu di halaman Profil untuk mengikuti.');
    setSibuk(true);
    const { error } = diikuti
      ? await db.from('follows').delete().eq('follower_id', user.id).eq('followed_id', id)
      : await db.from('follows').insert({ follower_id: user.id, followed_id: id });
    if (error) setPesan('Gagal mengikuti, coba lagi.');
    else { setPesan(''); setDiikuti(!diikuti); await muat(); setVersi((v) => v + 1); }
    setSibuk(false);
  };

  const kena = (jenis: Jenis) => sekat.some((x) => x.target === id && x.jenis === jenis);
  const dibisukan = kena('bisu');
  const diblokir = kena('blokir');
  const atur = async (target: string, jenis: Jenis, pasang: boolean) => {
    if (!user) return;
    const { error } = pasang
      ? await db.from('sekat').insert({ pemilik: user.id, target, jenis })
      : await db.from('sekat').delete().eq('pemilik', user.id).eq('target', target).eq('jenis', jenis);
    setPanel(null);
    if (error) return setPesan('Gagal disimpan. Pastikan supabase/profil.sql sudah dijalankan.');
    const aksi = { bisu: ['Dibisukan.', 'Tidak dibisukan lagi.'], blokir: ['Diblokir.', 'Blokir dibuka.'] }[jenis];
    setPesan(aksi[pasang ? 0 : 1]);
    if (pasang && jenis === 'blokir' && target === id) setDiikuti(false);
    await Promise.all([muatSekat(), muat()]);
    setVersi((v) => v + 1);
  };

  const salin = async (teks: string, sukses: string) => {
    try { await navigator.clipboard.writeText(teks); setPesan(sukses); } catch { setPesan(teks); }
    setPanel(null);
  };
  const tautan = () => `${window.location.origin}/u/${id}`;
  const bagikan = async () => {
    if (!navigator.share) return salin(tautan(), 'Tautan profil disalin.');
    try { await navigator.share({ title: nama, url: tautan() }); } catch {} // dibatalkan
  };

  const hitungan: { label: string; nilai: number; Icon: typeof Heart; warna: string; tab?: Tab }[] = [
    { label: 'Komentar', nilai: p.komentar, Icon: MessageCircle, warna: 'text-sky-400 bg-sky-500/10', tab: 'Komentar' },
    { label: 'Suka diterima', nilai: p.reaksi ?? 0, Icon: Heart, warna: 'text-pink-400 bg-pink-500/10' },
    { label: 'Pengikut', nilai: p.pengikut, Icon: Users, warna: 'text-emerald-400 bg-emerald-500/10', tab: 'Pengikut' },
    { label: 'Mengikuti', nilai: p.mengikuti, Icon: UserCheck, warna: 'text-violet-400 bg-violet-500/10', tab: 'Mengikuti' },
  ];
  const TAB: [Tab, typeof Heart][] = [['Postingan', MessageSquare], ['Komentar', MessageCircle], ['Koleksi', Grid2x2], ['Aktivitas', Activity], ['Pengikut', Users], ['Mengikuti', UserCheck]];

  return (
    <div className="space-y-4">
      <div>
        <div className="-mx-4 -mt-4 aspect-[5/2] overflow-hidden bg-gradient-to-br from-primary/70 via-primary-dark/40 to-bg">
          {p.banner_url && <ProfileBanner url={p.banner_url} />}
        </div>
        <div className="relative -mt-12 flex items-end justify-between gap-2">
          <FramedAvatar url={p.avatar_url} name={nama} frame={p.frame} className="h-28 w-28" />
          {!saya && (
            <div className="flex gap-2">
              <button type="button" onClick={bagikan} aria-label="Bagikan profil" className={GARIS}><Share2 className="h-4 w-4" /></button>
              <button type="button" onClick={() => setPanel('menu')} aria-label="Menu lainnya" className={GARIS}><Ellipsis className="h-4 w-4" /></button>
              {diblokir
                ? <button type="button" onClick={() => atur(id, 'blokir', false)} className={`${UTAMA} min-w-24`}>Buka blokir</button>
                : <button type="button" onClick={ikuti} disabled={sibuk} className={`${diikuti ? GARIS : UTAMA} min-w-24`}>{diikuti ? 'Berhenti ikuti' : 'Ikuti'}</button>}
            </div>
          )}
          {saya && <button type="button" onClick={bagikan} aria-label="Bagikan profil" className={GARIS}><Share2 className="h-4 w-4" /></button>}
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem] font-bold">
          <h1 className="mr-1 min-w-0 break-words text-2xl font-extrabold text-text">{nama}</h1>
          {admin && <span className="rounded-full bg-rose-400 px-2.5 py-0.5 text-black">{p.role === 'super_admin' ? 'Super Admin' : 'Admin'}</span>}
          <span className="rounded-full border border-amber-400/60 bg-amber-400/10 px-2.5 py-0.5 text-amber-400">{rank.name}</span>
          {p.peringkat && <Link href="/leaderboard" className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-text"><Trophy className="h-3 w-3" /> #{p.peringkat}</Link>}
        </div>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
          {p.nomor && <span>ID: {p.nomor}</span>}
          <span>@{p.username}</span>
          {p.online && <span className="flex items-center gap-1.5 text-emerald-500"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Online</span>}
        </p>
        <Lencana data={p} />
        {p.bio ? <p className="break-words text-sm text-text">{p.bio}</p> : saya && <Link href="/akun" className="block text-sm text-muted">Tulis bio</Link>}
        <div>
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="font-bold text-text">Lv.{level}</span>
            <span className="h-1.5 w-28 overflow-hidden rounded-full bg-border"><span className="block h-full bg-primary" style={{ width: `${persen}%` }} /></span>
            <span>{angka(p.qi)} Qi</span>
          </div>
          <p className="mt-1 text-xs text-muted">{next ? `${angka(next.min - p.qi)} Qi lagi menuju ${next.name}` : 'Tingkat tertinggi'}</p>
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" /> <span><b className="text-text">{angka(p.bab)}</b> bab dibaca</span></span>
          <span><b className="text-text">{angka(p.pesan)}</b> pesan</span>
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Waktu baca', nilai: lamaBaca(p.detik_baca ?? 0), Icon: Clock },
          { label: 'Bergabung', nilai: tanggal(p.created_at), Icon: Calendar },
          { label: 'Umur akun', nilai: umurAkun(p.created_at), Icon: Hourglass },
        ].map(({ label, nilai, Icon }) => (
          <div key={label} className="rounded-2xl border border-border bg-surface px-2 py-3 text-center">
            <Icon className="mx-auto h-5 w-5 text-primary-light" />
            <p className="mt-1.5 text-sm font-bold text-text">{nilai}</p>
            <p className="text-[0.6875rem] text-muted">{label}</p>
          </div>
        ))}
      </div>

      {saya ? (
        <div className="grid grid-cols-2 gap-2">
          <Link href="/akun" className={UTAMA}><Pencil className="h-4 w-4" /> Ubah profil</Link>
          <Link href="/pengaturan" className={UTAMA}><Palette className="h-4 w-4" /> Tampilan</Link>
          <button type="button" onClick={() => setPanel('sandi')} className={GARIS}><KeyRound className="h-4 w-4" /> Kata sandi</button>
          <Link href="/komunitas" className={GARIS}><MessagesSquare className="h-4 w-4" /> Chat grup</Link>
          <button type="button" onClick={() => setPanel('sekat')} className={`${GARIS} col-span-2`}><Ban className="h-4 w-4" /> Diblokir dan dibisukan ({sekat.length})</button>
        </div>
      ) : (
        <Link href={`/komunitas?sebut=${encodeURIComponent(p.username)}`} className={`${GARIS} w-full`}><AtSign className="h-4 w-4" /> Mention di chat</Link>
      )}
      {(dibisukan || diblokir) && (
        <p className="rounded-xl border border-border bg-surface px-3 py-2 text-center text-xs text-muted">
          Kamu {diblokir ? 'memblokir' : 'membisukan'} pengguna ini. Komentar, postingan, dan chatnya disembunyikan.
        </p>
      )}
      {pesan && <p role="status" className="break-all text-center text-xs text-primary-light">{pesan}</p>}

      <div className="grid grid-cols-2 gap-2">
        {hitungan.map(({ label, nilai, Icon, warna, tab: tujuan }) => (
          <button key={label} type="button" disabled={!tujuan} onClick={() => tujuan && setTab(tujuan)} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left">
            <span className={`rounded-full p-2.5 ${warna}`}><Icon className="h-5 w-5" /></span>
            <span><span className="block text-lg font-bold text-text">{angka(nilai)}</span><span className="block text-xs text-muted">{label}</span></span>
          </button>
        ))}
      </div>

      {saya && komunitas && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl border border-border bg-surface p-4">
          {[
            ['Online sekarang', komunitas.online], ['Aktif hari ini', komunitas.aktif],
            ['Komentar hari ini', komunitas.komentar_hari_ini], ['Anggota', komunitas.anggota],
            ['Total komentar', komunitas.komentar], ['Server komik', SERVERS.length],
          ].map(([label, nilai]) => (
            <p key={label}><span className="block text-lg font-bold text-text">{angka(Number(nilai))}</span><span className="block text-xs text-muted">{label}</span></p>
          ))}
        </div>
      )}

      <div>
        <div role="tablist" className="no-scrollbar flex overflow-x-auto border-b border-border">
          {TAB.map(([t, Icon]) => (
            <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)}
              className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-sm font-semibold ${tab === t ? 'border-primary text-text' : 'border-transparent text-muted'}`}>
              <Icon className="h-4 w-4" /> {t}
            </button>
          ))}
        </div>
        <div className="space-y-2 pt-3">
          <IsiTab key={`${tab}-${versi}`} tab={tab} profil={p} saya={saya} onUbah={muat} />
        </div>
      </div>

      {panel === 'menu' && (
        <Lembar judul={nama} onTutup={() => setPanel(null)}>
          <button type="button" onClick={() => salin(tautan(), 'Tautan profil disalin.')} className={`${GARIS} w-full`}><Copy className="h-4 w-4" /> Salin tautan profil</button>
          <button type="button" onClick={() => salin(`@${p.username}`, 'Username disalin.')} className={`${GARIS} w-full`}><AtSign className="h-4 w-4" /> Salin username</button>
          {user && (
            <button type="button" onClick={() => atur(id, 'bisu', !dibisukan)} className={`${GARIS} w-full`}><BellOff className="h-4 w-4" /> {dibisukan ? 'Batal bisukan' : 'Bisukan aktivitas'}</button>
          )}
          {user && (
            <button type="button" onClick={() => (diblokir ? atur(id, 'blokir', false) : setPanel('blokir'))} className={`${GARIS} w-full`}><Ban className="h-4 w-4" /> {diblokir ? 'Buka blokir' : 'Blokir pengguna'}</button>
          )}
          {user && <button type="button" onClick={() => setPanel('lapor')} className={`${GARIS} w-full !text-rose-400`}><Flag className="h-4 w-4" /> Laporkan pengguna</button>}
        </Lembar>
      )}
      {panel === 'blokir' && (
        <Lembar judul={`Blokir ${nama}?`} onTutup={() => setPanel(null)}>
          <p className="text-sm text-muted">Kalian berhenti saling mengikuti, dia tidak bisa mengikutimu lagi, dan komentar serta chatnya tidak tampil untukmu.</p>
          <button type="button" onClick={() => atur(id, 'blokir', true)} className={`${TOMBOL} w-full border-rose-600 bg-rose-600 text-white`}>Blokir pengguna</button>
        </Lembar>
      )}
      {panel === 'sekat' && (
        <Lembar judul="Diblokir dan dibisukan" onTutup={() => setPanel(null)}>
          {!sekat.length && <p className="py-4 text-center text-sm text-muted">Belum ada.</p>}
          {sekat.map((x) => (
            <div key={`${x.target}-${x.jenis}`} className="flex items-center gap-3">
              <Link href={`/u/${x.target}`} className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-text">@{x.profiles.username}</span>
                <span className="block text-xs text-muted">{x.jenis === 'blokir' ? 'Diblokir' : 'Dibisukan'}</span>
              </Link>
              <button type="button" onClick={() => atur(x.target, x.jenis, false)} className={GARIS}>{x.jenis === 'blokir' ? 'Buka blokir' : 'Batal bisukan'}</button>
            </div>
          ))}
        </Lembar>
      )}
      {panel === 'lapor' && user && (
        <Lembar judul={`Laporkan ${nama}`} onTutup={() => setPanel(null)}>
          {['Spam atau iklan', 'Kata kasar atau melecehkan', 'Foto atau nama tidak pantas', 'Menyamar jadi orang lain'].map((alasan) => (
            <button key={alasan} type="button" className={`${GARIS} w-full`} onClick={async () => {
              const { error } = await db.from('lapor_user').insert({ pelapor: user.id, target: id, alasan });
              setPesan(!error ? 'Laporan terkirim.' : error.code === '23505' ? 'Pengguna ini sudah kamu laporkan.' : 'Laporan gagal dikirim.');
              setPanel(null);
            }}>{alasan}</button>
          ))}
        </Lembar>
      )}
      {panel === 'sandi' && (
        <Lembar judul="Ganti kata sandi" onTutup={() => setPanel(null)}>
          <form className="space-y-2" onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const sandi = String(f.get('sandi'));
            if (sandi !== String(f.get('ulang'))) return setPesan('Kata sandi tidak sama.');
            const { error } = await db.auth.updateUser({ password: sandi });
            if (error) return setPesan(error.message);
            setPesan('Kata sandi diganti.');
            setPanel(null);
          }}>
            <input name="sandi" type="password" required minLength={6} autoComplete="new-password" placeholder="Kata sandi baru" className={`${KOTAK} w-full`} />
            <input name="ulang" type="password" required minLength={6} autoComplete="new-password" placeholder="Ulangi kata sandi" className={`${KOTAK} w-full`} />
            <button type="submit" className={`${UTAMA} w-full`}>Simpan kata sandi</button>
            {pesan && <p role="status" className="text-center text-xs text-primary-light">{pesan}</p>}
          </form>
        </Lembar>
      )}
    </div>
  );
}

const Kosong = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">{children}</p>
);

/** Dipasang ulang tiap ganti tab, jadi data tab lain tidak pernah tercampur. */
function IsiTab({ tab, profil: p, saya, onUbah }: { tab: Tab; profil: Profil; saya: boolean; onUbah: () => void }) {
  const [baris, setBaris] = useState<Baris[]>([]);
  const [orang, setOrang] = useState<Orang[]>([]);
  const [komik, setKomik] = useState<Komik[] | null>([]);
  const [status, setStatus] = useState('Memuat…');
  const [tulis, setTulis] = useState('');
  const [pilih, setPilih] = useState(0);
  const [sumber, setSumber] = useState<Komik[]>([]);

  const muat = useCallback(async () => {
    const db = getSupabaseBrowserClient()!;
    const gagal = () => setStatus('Gagal dimuat. Coba buka tab ini lagi.');

    if (tab === 'Pengikut' || tab === 'Mengikuti') {
      const [kolom, lawan] = tab === 'Pengikut' ? ['followed_id', 'follower_id'] : ['follower_id', 'followed_id'];
      const { data, error } = await db.from('follows')
        .select(`profiles!follows_${lawan}_fkey(id, username, display_name, avatar_url, frame)`)
        .eq(kolom, p.id).order('created_at', { ascending: false }).limit(100);
      if (error) return gagal();
      setOrang(((data ?? []) as unknown as { profiles: Orang }[]).map((x) => x.profiles));
    } else if (tab === 'Koleksi') {
      if (saya) setKomik(getBookmarks());
      else {
        const { data, error } = await db.rpc('koleksi_profil', { p_id: p.id });
        if (error) return gagal();
        setKomik(data === null ? null : (data as Komik[]).filter((k) => !dibuang(k.judul) && !/(18|21)\+/.test(k.judul)));
      }
    } else {
      const ambil = (tabel: 'posts' | 'chapter_comments') =>
        db.from(tabel).select('*').eq('user_id', p.id).order('created_at', { ascending: false }).limit(30);
      const dariPost = (r: Record<string, string>): Baris => ({
        id: r.id, kepala: r.comic_title || r.comic_slug, isi: r.body, waktu: r.created_at, href: buildDetailHref(r.source, r.comic_slug),
      });
      const dariKomentar = (r: Record<string, string>): Baris => ({
        id: r.id, kepala: r.comic_slug.replace(/-/g, ' '), isi: r.is_spoiler ? 'Komentar spoiler' : r.body,
        waktu: r.created_at, href: buildChapterHref(r.source, r.chapter_slug),
      });
      if (tab === 'Postingan' || tab === 'Komentar') {
        const { data, error } = await ambil(tab === 'Postingan' ? 'posts' : 'chapter_comments');
        if (error) return gagal();
        setBaris((data ?? []).map(tab === 'Postingan' ? dariPost : dariKomentar));
      } else {
        // Aktivitas hanya dari hal yang memang publik, bukan riwayat baca
        const [post, komen, ikut] = await Promise.all([
          ambil('posts'), ambil('chapter_comments'),
          db.from('follows').select('followed_id, created_at, profiles!follows_followed_id_fkey(username)')
            .eq('follower_id', p.id).order('created_at', { ascending: false }).limit(30),
        ]);
        if (post.error || komen.error || ikut.error) return gagal();
        const mengikuti = (ikut.data ?? []) as unknown as { followed_id: string; created_at: string; profiles: { username: string } }[];
        setBaris([
          ...(post.data ?? []).map(dariPost).map((b) => ({ ...b, kepala: `Memposting soal ${b.kepala}` })),
          ...(komen.data ?? []).map(dariKomentar).map((b) => ({ ...b, id: `k${b.id}`, kepala: `Berkomentar di ${b.kepala}` })),
          ...mengikuti.map((f) => ({ id: f.followed_id, kepala: `Mengikuti @${f.profiles.username}`, isi: '', waktu: f.created_at, href: `/u/${f.followed_id}` })),
        ].sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, 40));
      }
    }
    setStatus('');
  }, [tab, p.id, saya]);
  useEffect(() => { muat(); }, [muat]);

  useEffect(() => {
    if (!saya || tab !== 'Postingan') return;
    const semua = [...getHistory(), ...getBookmarks()];
    setSumber([...new Map(semua.map((c) => [`${c.source}/${c.slug}`, c])).values()]);
  }, [saya, tab]);

  const db = getSupabaseBrowserClient()!;
  const posting = async () => {
    const c = sumber[pilih];
    if (!c) return;
    if (tulis.trim().length < 10) return setStatus('Minimal 10 karakter.');
    const { error } = await db.from('posts').insert({ user_id: p.id, source: c.source, comic_slug: c.slug, comic_title: c.judul, body: tulis.trim() });
    if (error) return setStatus(error.message);
    setTulis('');
    await muat();
    onUbah();
  };
  const bukaKoleksi = async () => {
    const nyala = !p.koleksi_publik;
    const { error } = await db.from('profiles').update({ koleksi_publik: nyala }).eq('id', p.id);
    if (error) return setStatus('Setelan gagal disimpan. Pastikan supabase/profil.sql sudah dijalankan.');
    if (nyala) await sinkronKoleksi(db, p.id).catch(() => setStatus('Koleksi belum tersinkron ke akun.'));
    onUbah();
  };

  if (status === 'Memuat…') return <p className="py-10 text-center text-sm text-muted">{status}</p>;
  const catatan = status && <p role="status" className="text-center text-xs text-rose-300">{status}</p>;

  if (tab === 'Pengikut' || tab === 'Mengikuti') return (
    <>
      {catatan}
      {!orang.length && <Kosong>{tab === 'Pengikut' ? 'Belum ada pengikut.' : 'Belum mengikuti siapa pun.'}</Kosong>}
      {orang.map((o) => (
        <Link key={o.id} href={`/u/${o.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
          <FramedAvatar url={o.avatar_url} name={o.display_name || o.username} frame={o.frame} still className="h-11 w-11" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-text">{o.display_name || o.username}</span>
            <span className="block truncate text-xs text-muted">@{o.username}</span>
          </span>
        </Link>
      ))}
    </>
  );

  if (tab === 'Koleksi') return (
    <>
      {saya && (
        <button type="button" onClick={bukaKoleksi} aria-pressed={!!p.koleksi_publik} className={`${GARIS} w-full`}>
          {p.koleksi_publik ? <Users className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          {p.koleksi_publik ? 'Terlihat orang lain. Ketuk untuk sembunyikan' : 'Hanya kamu yang lihat. Ketuk untuk tampilkan'}
        </button>
      )}
      {catatan}
      {komik === null && <Kosong>Koleksi ini disembunyikan pemiliknya.</Kosong>}
      {komik?.length === 0 && <Kosong>Belum ada komik di koleksi.</Kosong>}
      <div className="grid grid-cols-3 gap-2">
        {komik?.map((k) => (
          <TautanKomik key={`${k.source}/${k.slug}`} comic={k as ComicCardItem} className="block min-w-0">
            <div className="aspect-[3/4] overflow-hidden rounded-xl bg-surface">
              <SampulKomik comic={k as ComicCardItem} className="h-full w-full object-cover" />
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-text">{k.judul}</p>
          </TautanKomik>
        ))}
      </div>
    </>
  );

  return (
    <>
      {saya && tab === 'Postingan' && sumber.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-border bg-surface p-3">
          <select aria-label="Pilih komik" value={pilih} onChange={(e) => setPilih(Number(e.target.value))} className={`${KOTAK} w-full`}>
            {sumber.map((c, i) => <option key={`${c.source}/${c.slug}`} value={i}>{c.judul}</option>)}
          </select>
          <textarea value={tulis} onChange={(e) => setTulis(e.target.value)} maxLength={2000} placeholder="Tulis pendapatmu soal komik ini" className={`${KOTAK} w-full`} />
          <button type="button" onClick={posting} className={UTAMA}>Posting</button>
        </div>
      )}
      {catatan}
      {!baris.length && <Kosong>{tab === 'Postingan' ? 'Belum ada postingan.' : tab === 'Komentar' ? 'Belum ada komentar.' : 'Belum ada aktivitas.'}</Kosong>}
      {baris.map((b) => (
        <Link key={b.id} href={b.href} className="block rounded-2xl border border-border bg-surface p-3">
          <p className="flex justify-between gap-3 text-xs text-muted">
            <span className="min-w-0 truncate font-semibold capitalize">{b.kepala}</span><span className="shrink-0">{tanggal(b.waktu)}</span>
          </p>
          {b.isi && <div className="mt-1 line-clamp-4"><CommentBody text={b.isi} /></div>}
        </Link>
      ))}
    </>
  );
}
