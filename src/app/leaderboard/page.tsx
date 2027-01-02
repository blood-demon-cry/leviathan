'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Crown, Info, Infinity as Selamanya, Zap } from 'lucide-react';
import { FramedAvatar } from '@/components/profil/FramedAvatar';
import { RANKS, rankOf } from '@/lib/qi';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

interface Baris {
  id: string; username: string; display_name: string | null; avatar_url: string | null; frame: string;
  qi: number; qi_total: number; bab: number; peringkat: number;
}

const PERIODE = [
  { label: 'Mingguan', hari: 7, icon: Zap },
  { label: 'Bulanan', hari: 30, icon: Calendar },
  { label: 'Selamanya', hari: null, icon: Selamanya },
] as const;

const PODIUM = [
  'border-amber-400 bg-amber-400/10 text-amber-300 min-h-[12.5rem]',
  'border-slate-400/60 bg-slate-400/10 text-slate-300 min-h-[11rem]',
  'border-orange-700/70 bg-orange-700/10 text-orange-400 min-h-[10.25rem]',
];

const nama = (r: Baris) => r.display_name || r.username;
const angka = (n: number) => n.toLocaleString('id-ID');

function BarisPeringkat({ r, puncak, saya }: { r: Baris; puncak: number; saya?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border p-3 ${saya ? 'border-primary bg-surface-elevated shadow-lg' : 'border-border bg-surface'}`}>
      <span className="w-9 shrink-0 text-sm font-bold tabular-nums text-primary-light">#{r.peringkat}</span>
      <Link href={`/u/${r.id}`} aria-label={`Profil ${nama(r)}`} className="shrink-0">
        <FramedAvatar url={r.avatar_url} name={nama(r)} frame={r.frame} still={!saya} className="h-12 w-12" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-semibold text-text">{nama(r)}</p>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-primary-light">{angka(r.qi)} Qi</span>
        </div>
        <div className="my-1.5 h-1.5 overflow-hidden rounded-full bg-border">
          <div className="h-full rounded-full bg-primary" style={{ width: `${puncak ? Math.min(100, (r.qi / puncak) * 100) : 0}%` }} />
        </div>
        <p className="truncate text-[0.6875rem] text-muted">{angka(r.bab)} bab, {rankOf(r.qi_total).name}</p>
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  const router = useRouter();
  const userId = useSession().user?.id;
  const [hari, setHari] = useState<7 | 30 | null>(null);
  const [rows, setRows] = useState<Baris[]>([]);
  const [saya, setSaya] = useState<Baris | null>(null);
  const [status, setStatus] = useState<'muat' | 'siap' | 'gagal'>('muat');
  const [info, setInfo] = useState(false);

  useEffect(() => {
    const db = getSupabaseBrowserClient();
    if (!db) return setStatus('gagal');
    let batal = false;
    setStatus('muat');
    setSaya(null);
    const ambil = () => db.rpc('leaderboard_periode', { p_hari: hari });
    Promise.all([
      ambil().order('peringkat').limit(50),
      userId ? ambil().eq('id', userId).maybeSingle() : null,
    ]).then(([atas, aku]) => {
      if (batal) return;
      if (atas.error) return setStatus('gagal');
      setRows((atas.data ?? []) as Baris[]);
      setSaya((aku?.data ?? null) as Baris | null);
      setStatus('siap');
    });
    return () => { batal = true; };
  }, [hari, userId]);

  const puncak = rows[0]?.qi ?? 0;
  // urutan tampil di podium: #2, #1, #3
  const podium = [1, 0, 2].filter((i) => rows[i]);

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => router.back()} aria-label="Kembali" className="rounded-xl p-2 text-text">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="flex-1 text-lg font-bold text-text">Papan Peringkat</h1>
        <button type="button" onClick={() => setInfo(!info)} aria-expanded={info} className="inline-flex items-center gap-1.5 rounded-xl border border-primary/50 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary-light">
          <Info className="h-4 w-4" /> Info
        </button>
      </div>

      {info && (
        <div className="space-y-2 rounded-2xl border border-border bg-surface p-4 text-xs text-muted">
          <p>Qi didapat dari membaca chapter. Satu chapter dihitung sekali, minimal 25 detik, maksimal 100 chapter per 24 jam.</p>
          <p>Mingguan menghitung 7 hari terakhir, bulanan 30 hari terakhir.</p>
          <ul className="grid grid-cols-2 gap-x-3 text-text">
            {RANKS.map((r) => <li key={r.name} className="flex justify-between gap-2"><span className="truncate">{r.name}</span><span className="tabular-nums text-muted">{angka(r.min)}</span></li>)}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-1">
        {PERIODE.map(({ label, hari: h, icon: Icon }) => (
          <button key={label} type="button" onClick={() => setHari(h)} aria-pressed={hari === h} className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ${hari === h ? 'bg-primary text-white' : 'text-muted'}`}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {status !== 'siap' ? (
        <p className="py-10 text-center text-sm text-muted">
          {status === 'muat' ? 'Memuat peringkat…' : 'Peringkat gagal dimuat. Pastikan supabase/leaderboard.sql sudah dijalankan.'}
        </p>
      ) : !rows.length ? (
        <p className="py-10 text-center text-sm text-muted">Belum ada yang membaca di periode ini.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 items-end gap-2 pt-3">
            {podium.map((i) => {
              const r = rows[i];
              return (
                <div key={r.id} className={`relative flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border p-2 ${PODIUM[i]} ${i === 0 ? 'col-start-2' : i === 1 ? 'col-start-1' : 'col-start-3'} row-start-1`}>
                  {i === 0 && <Crown className="absolute -top-3 h-6 w-6 fill-amber-400 text-amber-400" />}
                  <span className="text-xs font-bold">#{r.peringkat}</span>
                  <Link href={`/u/${r.id}`} aria-label={`Profil ${nama(r)}`}>
                    <FramedAvatar url={r.avatar_url} name={nama(r)} frame={r.frame} className={i === 0 ? 'h-20 w-20' : 'h-16 w-16'} />
                  </Link>
                  <p className="w-full truncate text-center text-xs font-semibold text-text">{nama(r)}</p>
                  <p className="text-[0.6875rem] tabular-nums">{angka(r.qi)} Qi</p>
                </div>
              );
            })}
          </div>

          {rows.length > 3 && (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-text">Peringkat lainnya</h2>
              {rows.slice(3).map((r) => <BarisPeringkat key={r.id} r={r} puncak={puncak} />)}
            </div>
          )}

          {saya && (
            <div className="sticky bottom-24 z-30">
              <BarisPeringkat r={saya} puncak={puncak} saya />
            </div>
          )}
        </>
      )}
    </div>
  );
}
