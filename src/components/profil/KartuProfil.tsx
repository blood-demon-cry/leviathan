'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AtSign, BookOpen, Calendar, ExternalLink, MessageCircle, MessageSquare, Pencil, Trophy, UserPlus } from 'lucide-react';
import { FramedAvatar } from './FramedAvatar';
import { Lencana } from './Lencana';
import { ProfileBanner } from './ProfileBanner';
import { Lembar } from '@/components/ui/Lembar';
import { RANKS, rankOf } from '@/lib/qi';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

interface Profil {
  id: string; username: string; display_name: string | null; avatar_url: string | null; banner_url: string | null;
  frame: string; role: string; bio: string | null; created_at: string;
  qi: number; bab: number; peringkat: number | null; komentar: number; pesan: number; pengikut: number; mengikuti: number;
  nomor?: number; online?: boolean; reaksi?: number; postingan?: number;
}
type Orang = { id: string; username: string; display_name: string | null; avatar_url: string | null; frame: string };
type Arah = 'Pengikut' | 'Mengikuti';

const angka = (n: number) => n.toLocaleString('id-ID', { notation: n >= 10000 ? 'compact' : 'standard' });
const TOMBOL = 'flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-bold';
const GARIS = `${TOMBOL} border-primary/40 text-text`;

export function KartuProfil({ id, onMention }: { id: string; onMention?: (username: string) => void }) {
  const { user } = useSession();
  const [p, setP] = useState<Profil | null>(null);
  const [status, setStatus] = useState('Memuat profil…');
  const [diikuti, setDiikuti] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [bio, setBio] = useState<string | null>(null);
  const [daftar, setDaftar] = useState<{ arah: Arah; orang: Orang[] } | null>(null);
  const saya = user?.id === id;

  const muat = useCallback(async () => {
    const db = getSupabaseBrowserClient();
    if (!db) return setStatus('Profil belum tersedia.');
    let { data, error } = await db.rpc('profil_lengkap', { p_id: id });
    if (error) ({ data, error } = await db.rpc('profil_publik', { p_id: id }));
    if (error || !data) return setStatus(error ? 'Profil gagal dimuat. Pastikan supabase/sosial.sql sudah dijalankan.' : 'Profil tidak ditemukan.');
    setP(data as Profil);
    if (user && user.id !== id) {
      const f = await db.from('follows').select('followed_id').eq('follower_id', user.id).eq('followed_id', id).maybeSingle();
      setDiikuti(!!f.data);
    }
  }, [id, user]);
  useEffect(() => { muat(); }, [muat]);

  if (!p) return <p className="py-8 text-center text-sm text-muted">{status}</p>;

  const db = getSupabaseBrowserClient()!;
  const nama = p.display_name || p.username;
  const admin = p.role === 'admin' || p.role === 'super_admin';
  const rank = rankOf(p.qi);
  const next = RANKS.find((r) => r.min > p.qi);
  const persen = next ? ((p.qi - rank.min) / (next.min - rank.min)) * 100 : 100;
  const hari = Math.max(0, Math.floor((Date.now() - new Date(p.created_at).getTime()) / 86_400_000));

  const ikuti = async () => {
    if (!user) return setStatus('Masuk dulu untuk mengikuti.');
    setSibuk(true);
    const { error } = diikuti
      ? await db.from('follows').delete().eq('follower_id', user.id).eq('followed_id', id)
      : await db.from('follows').insert({ follower_id: user.id, followed_id: id });
    if (error) setStatus('Gagal, coba lagi.');
    else { setDiikuti(!diikuti); await muat(); }
    setSibuk(false);
  };

  const bukaDaftar = async (arah: Arah) => {
    const [kolom, orang] = arah === 'Pengikut' ? ['followed_id', 'follower_id'] : ['follower_id', 'followed_id'];
    // follows punya dua relasi ke profiles, jadi relasinya harus disebut
    const { data } = await db.from('follows')
      .select(`profiles!follows_${orang}_fkey(id, username, display_name, avatar_url, frame)`)
      .eq(kolom, id).order('created_at', { ascending: false }).limit(100);
    setDaftar({ arah, orang: ((data ?? []) as unknown as { profiles: Orang }[]).map((x) => x.profiles) });
  };

  const simpanBio = async () => {
    const { error } = await db.from('profiles').update({ bio: bio?.trim() || null }).eq('id', id);
    if (error) return setStatus('Bio gagal disimpan.');
    setBio(null);
    muat();
  };

  const STAT = [
    { label: 'Komentar', nilai: p.komentar, Icon: MessageCircle },
    { label: 'Pesan', nilai: p.pesan, Icon: MessageSquare },
    { label: 'Pengikut', nilai: p.pengikut, Icon: UserPlus, arah: 'Pengikut' as const },
    { label: 'Mengikuti', nilai: p.mengikuti, Icon: UserPlus, arah: 'Mengikuti' as const },
  ];

  return (
    <div className={`overflow-hidden rounded-3xl border-2 bg-surface ${admin ? 'border-amber-400' : 'border-primary/60'}`}>
      <div className="aspect-[3/1] w-full bg-gradient-to-br from-primary/60 to-surface-elevated">
        {p.banner_url && <ProfileBanner url={p.banner_url} />}
      </div>
      <div className="space-y-3 p-4">
        <div className="-mt-12 flex items-end justify-between">
          <FramedAvatar url={p.avatar_url} name={nama} frame={p.frame} className="h-24 w-24" />
          {p.peringkat && <Link href="/leaderboard" className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-surface px-3 py-1 text-xs font-bold text-primary-light"><Trophy className="h-3.5 w-3.5" /> #{p.peringkat}</Link>}
        </div>

        <div>
          <p className={`break-words bg-gradient-to-r bg-clip-text text-xl font-extrabold text-transparent ${admin ? 'from-amber-300 to-red-400' : 'from-text to-primary-light'}`}>{nama}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.6875rem] font-semibold">
            {p.nomor && <span className="text-xs font-normal text-muted">ID: {p.nomor}</span>}
            <span className="mr-1 text-xs font-normal text-muted">@{p.username}</span>
            {p.online && <span className="text-emerald-500">● Online</span>}
            {admin && <span className="rounded-md bg-amber-400 px-2 py-0.5 text-black">{p.role === 'super_admin' ? 'Super Admin' : 'Admin'}</span>}
            <span className="rounded-md bg-primary/20 px-2 py-0.5 text-primary-light">{rank.name}</span>
          </div>
        </div>

        <Lencana data={p} />

        {bio !== null ? (
          <div className="flex gap-2">
            <input autoFocus value={bio} maxLength={160} onChange={(e) => setBio(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && simpanBio()} placeholder="Ceritain dirimu…" className="min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text" />
            <button type="button" onClick={simpanBio} className="rounded-xl bg-primary px-3 text-xs font-bold text-white">Simpan</button>
          </div>
        ) : saya ? (
          <button type="button" onClick={() => setBio(p.bio ?? '')} className="flex items-center gap-1.5 text-left text-sm text-text">{p.bio || <span className="text-muted">Tulis bio</span>} <Pencil className="h-3.5 w-3.5 shrink-0 text-muted" /></button>
        ) : p.bio && <p className="break-words text-sm text-text">{p.bio}</p>}

        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Calendar className="h-3.5 w-3.5" /> Gabung {new Date(p.created_at).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}, {hari} hari
        </p>

        <div className="text-xs">
          <div className="flex justify-between font-semibold text-text"><span>✦ {angka(p.qi)} Qi</span><span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" /> {angka(p.bab)} bab</span></div>
          <div className="my-1.5 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary" style={{ width: `${persen}%` }} /></div>
          <p className="text-muted">{next ? `${angka(next.min - p.qi)} Qi lagi menuju ${next.name}` : 'Tingkat tertinggi'}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {STAT.map(({ label, nilai, Icon, arah }) => (
            <button key={label} type="button" disabled={!arah} onClick={() => arah && bukaDaftar(arah)} className="flex items-center gap-2.5 rounded-2xl border border-primary/25 bg-primary/10 p-3 text-left">
              <span className="rounded-full bg-primary/20 p-2 text-primary-light"><Icon className="h-4 w-4" /></span>
              <span><span className="block text-base font-bold text-text">{angka(nilai)}</span><span className="block text-[0.6875rem] text-muted">{label}</span></span>
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          {saya ? (
            <>
              <Link href="/akun" className={`${TOMBOL} border-primary bg-primary text-white`}><Pencil className="h-3.5 w-3.5" /> Ubah profil</Link>
              <Link href={`/u/${id}`} className={GARIS}><ExternalLink className="h-3.5 w-3.5" /> Lihat profil</Link>
            </>
          ) : (
            <>
              <button type="button" onClick={ikuti} disabled={sibuk} aria-pressed={diikuti} className={diikuti ? GARIS : `${TOMBOL} border-primary bg-primary text-white`}>{diikuti ? 'Mengikuti ✓' : 'Ikuti'}</button>
              {onMention
                ? <button type="button" onClick={() => onMention(p.username)} className={GARIS}><AtSign className="h-3.5 w-3.5" /> Mention</button>
                : <Link href={`/komunitas?sebut=${encodeURIComponent(p.username)}`} className={GARIS}><AtSign className="h-3.5 w-3.5" /> Mention</Link>}
              <Link href={`/u/${id}`} className={GARIS}><ExternalLink className="h-3.5 w-3.5" /> Profil</Link>
            </>
          )}
        </div>
        {status !== 'Memuat profil…' && <p role="status" className="text-center text-xs text-rose-300">{status}</p>}
      </div>

      {daftar && (
        <Lembar judul={daftar.arah} onTutup={() => setDaftar(null)}>
          {!daftar.orang.length && <p className="py-4 text-center text-sm text-muted">Belum ada.</p>}
          {daftar.orang.map((o) => (
            <Link key={o.id} href={`/u/${o.id}`} onClick={() => setDaftar(null)} className="flex items-center gap-3">
              <FramedAvatar url={o.avatar_url} name={o.display_name || o.username} frame={o.frame} still className="h-11 w-11" />
              <span className="min-w-0 truncate text-sm font-semibold text-text">{o.display_name || o.username}</span>
            </Link>
          ))}
        </Lembar>
      )}
    </div>
  );
}
