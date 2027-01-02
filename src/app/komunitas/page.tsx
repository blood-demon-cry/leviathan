'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from '@/components/auth/AuthModal';
import { GambarStiker, PanelStiker, type Sticker } from '@/components/komunitas/Stiker';
import { KartuProfil } from '@/components/profil/KartuProfil';
import { Lembar } from '@/components/ui/Lembar';
import { FramedAvatar } from '@/components/profil/FramedAvatar';
import { rankOf } from '@/lib/qi';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

type Channel = 'general' | 'pengumuman';
type Msg = {
  id: string; user_id: string; body: string; created_at: string; reply_to: string | null; hidden?: boolean;
  sticker_id: string | null; stickers: Sticker | null;
  profiles: { username: string; display_name: string | null; avatar_url: string | null; frame: string; role: string } | null;
};
const nameOf = (m: Msg) => m.profiles?.display_name || m.profiles?.username || 'Pembaca';
const isAdmin = (role?: string) => role === 'admin' || role === 'super_admin';

export default function KomunitasPage() {
  const { user, ready } = useSession();
  const [channel, setChannel] = useState<Channel>('general');
  const [list, setList] = useState<Msg[]>([]);
  const [qi, setQi] = useState<Record<string, number>>({});
  const [role, setRole] = useState('user');
  const [reply, setReply] = useState<Msg | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [lihat, setLihat] = useState('');
  const [panel, setPanel] = useState(false);
  useEffect(() => {
    const sebut = new URLSearchParams(window.location.search).get('sebut');
    if (sebut) setText(`@${sebut} `);
  }, []);
  const [info, setInfo] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const db = getSupabaseBrowserClient();

  useEffect(() => {
    setRole('user');
    if (!db || !user) return;
    db.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data }) => setRole(data?.role ?? 'user'));
  }, [db, user]);

  const load = useCallback(async () => {
    if (!db) return;
    const { data, error } = await db.from('chat_messages')
      .select('*, profiles!chat_messages_user_id_fkey(username, display_name, avatar_url, frame, role), stickers(path, crop)')
      .eq('channel', channel).order('created_at', { ascending: false }).limit(100);
    if (error) return setError(error.message);
    const rows = (data as Msg[]).reverse();
    setList(rows);
    const { data: ranks } = await db.from('leaderboard').select('id, qi').in('id', [...new Set(rows.map((r) => r.user_id))]);
    setQi(Object.fromEntries((ranks ?? []).map((r) => [r.id, r.qi])));
  }, [db, channel]);

  useEffect(() => {
    if (!db) return;
    setList([]); setError(''); setReply(null); setText('');
    load();
    const ch = db.channel(`chat-${channel}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, () => load())
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [db, channel, load]);

  const last = list[list.length - 1]?.id;
  useEffect(() => { if (last) end.current?.scrollIntoView({ block: 'end' }); }, [last]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!db || !user || !body) return;
    const { error } = await db.from('chat_messages').insert({ user_id: user.id, body, channel, reply_to: reply?.id ?? null });
    if (error) return setError(error.message);
    setText(''); setReply(null); setError('');
    load();
  };

  const kirimStiker = async (id: string) => {
    if (!db || !user) return;
    setPanel(false);
    const { error } = await db.from('chat_messages').insert({ user_id: user.id, body: '', sticker_id: id, channel, reply_to: reply?.id ?? null });
    if (error) return setError(error.message);
    setReply(null); setError(''); load();
  };

  const simpanStiker = async (id: string) => {
    if (!db || !user || !confirm('Simpan stiker ini ke koleksimu?')) return;
    const { error } = await db.from('sticker_saves').insert({ user_id: user.id, sticker_id: id });
    if (error && error.code !== '23505') return setError(error.message);
    setError(''); setInfo(error ? 'Stiker ini sudah ada di koleksimu.' : 'Stiker disimpan.');
  };

  const hapusStiker = async (id: string, path: string) => {
    if (!db || !confirm('Hapus stiker ini permanen? Semua pesan yang memakainya ikut terhapus.')) return;
    const { error } = await db.from('stickers').delete().eq('id', id);
    if (error) return setError(error.message);
    const file = await db.storage.from('stickers').remove([path]);
    setError(file.error?.message ?? ''); load();
  };

  const lapor = async (m: Msg) => {
    if (!db || !user || !confirm('Laporkan pesan ini?')) return;
    const { error } = await db.from('chat_reports').insert({ message_id: m.id, user_id: user.id });
    if (error && error.code !== '23505') return setError(error.message);
    setError(''); setInfo(error ? 'Pesan ini sudah kamu laporkan.' : 'Laporan terkirim.');
  };

  const moderasi = async (fn: 'chat_bisukan' | 'chat_pulihkan', args: Record<string, unknown>, sukses: string) => {
    const { error } = await db!.rpc(fn, args);
    if (error) return setError(error.message);
    setError(''); setInfo(sukses); load();
  };

  const canWrite = !!user && (channel === 'general' || isAdmin(role));

  return (
    <div className="space-y-3 pb-24">
      <h1 className="text-xl font-bold text-text">Komunitas</h1>
      <div className="sticky top-16 z-20 grid grid-cols-2 gap-1 rounded-full border border-border bg-surface p-1">
        {(['general', 'pengumuman'] as Channel[]).map((c) => (
          <button key={c} type="button" aria-pressed={channel === c} onClick={() => setChannel(c)}
            className={`rounded-full py-2 text-sm font-semibold capitalize ${channel === c ? 'bg-primary text-white' : 'text-muted'}`}>{c}</button>
        ))}
      </div>

      {!list.length && !error && <p className="py-10 text-center text-sm text-muted">{channel === 'general' ? 'Belum ada obrolan.' : 'Belum ada pengumuman.'}</p>}
      {list.map((m) => {
        const quoted = m.reply_to ? list.find((x) => x.id === m.reply_to) : null;
        const mine = m.user_id === user?.id;
        return (
          <div key={m.id} className="flex items-start gap-2">
            <button type="button" onClick={() => setLihat(m.user_id)} aria-label={`Profil ${nameOf(m)}`} className="shrink-0">
              <FramedAvatar url={m.profiles?.avatar_url ?? null} name={nameOf(m)} frame={m.profiles?.frame ?? 'none'} className="h-14 w-14" />
            </button>
            <div className={`min-w-0 flex-1 rounded-2xl border p-3 ${isAdmin(m.profiles?.role) ? 'border-amber-400/60 bg-amber-500/10' : mine ? 'border-primary/60 bg-primary/15' : 'border-border bg-surface'}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => setLihat(m.user_id)} className="truncate text-sm font-bold text-primary-light">{nameOf(m)}</button>
                <span className="rounded-full border border-primary/40 px-2 text-[0.625rem] text-text">{rankOf(qi[m.user_id] ?? 0).name}</span>
                {isAdmin(m.profiles?.role) && <span className="rounded-full bg-amber-400 px-2 text-[0.625rem] font-bold text-black">{m.profiles?.role === 'super_admin' ? 'Super Admin' : 'Admin'}</span>}
              </div>
              {quoted && (
                <div className="mt-2 rounded-lg border-l-2 border-primary bg-black/30 px-2 py-1 text-xs text-muted">
                  <p className="font-semibold">{nameOf(quoted)}</p><p className="line-clamp-2">{quoted.sticker_id ? 'Stiker' : quoted.body}</p>
                </div>
              )}
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text">{m.body}</p>
              {m.stickers && <button type="button" aria-label="Simpan stiker" onClick={() => simpanStiker(m.sticker_id!)}><GambarStiker db={db!} s={m.stickers} /></button>}
              {m.hidden && <p className="mt-1 text-xs text-rose-300">Disembunyikan karena dilaporkan.</p>}
              <div className="mt-1 flex flex-wrap justify-end gap-3 text-[0.6875rem] text-muted">
                {user && !mine && !isAdmin(role) && !isAdmin(m.profiles?.role) && <button type="button" onClick={() => lapor(m)}>Lapor</button>}
                {isAdmin(role) && !mine && !isAdmin(m.profiles?.role) && <button type="button" onClick={() => {
                  if (confirm(`Bisukan ${nameOf(m)} selama 24 jam?`)) moderasi('chat_bisukan', { p_user: m.user_id, p_jam: 24 }, `${nameOf(m)} dibisukan 24 jam.`);
                }}>Bisukan</button>}
                {isAdmin(role) && m.hidden && <button type="button" onClick={() => moderasi('chat_pulihkan', { p_id: m.id }, 'Pesan ditampilkan lagi.')}>Pulihkan</button>}
                {isAdmin(role) && m.stickers && <button type="button" onClick={() => hapusStiker(m.sticker_id!, m.stickers!.path)}>Hapus stiker</button>}
                {canWrite && <button type="button" onClick={() => setReply(m)}>Balas</button>}
                {(mine || isAdmin(role)) && <button type="button" onClick={async () => {
                  const { error } = await db!.from('chat_messages').delete().eq('id', m.id);
                  if (error) setError(error.message); else load();
                }}>Hapus</button>}
                <span>{new Date(m.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>
          </div>
        );
      })}
      {error && <p className="text-center text-xs text-rose-300">{error}</p>}
      {info && <p role="status" className="text-center text-xs text-muted">{info}</p>}
      <div ref={end} className="scroll-mb-44" />

      {lihat && (
        <Lembar judul="Profil" onTutup={() => setLihat('')}>
          <KartuProfil key={lihat} id={lihat} onMention={(u) => { setText((t) => `${t}@${u} `); setLihat(''); }} />
        </Lembar>
      )}

      <div className="fixed inset-x-0 bottom-24 z-30 mx-auto max-w-md px-3">
        {canWrite ? (
          <form onSubmit={send} className="space-y-1 rounded-2xl border border-border bg-surface p-2">
            {reply && <button type="button" onClick={() => setReply(null)} className="block w-full truncate text-left text-xs text-muted">Membalas {nameOf(reply)} (ketuk untuk batal)</button>}
            <div className="flex gap-2">
              <button type="button" onClick={() => setPanel(true)} className="rounded-xl border border-border px-3 text-sm text-text">Stiker</button>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500}
                placeholder={channel === 'general' ? 'Ketik pesan...' : 'Tulis pengumuman...'}
                className="min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-text" />
              <button type="submit" className="rounded-xl bg-primary px-4 text-sm font-semibold text-white">Kirim</button>
            </div>
          </form>
        ) : ready && (channel === 'pengumuman' ? (
          <p className="rounded-2xl border border-border bg-surface p-3 text-center text-sm text-muted">Hanya admin yang bisa menulis pengumuman.</p>
        ) : (
          <button type="button" onClick={() => setAuthOpen(true)} className="w-full rounded-2xl border border-primary/50 bg-surface p-3 text-sm text-text">
            Kamu harus login dulu untuk ikut ngobrol. <span className="font-bold text-primary-light">Login</span>
          </button>
        ))}
      </div>
      {panel && user && db && <PanelStiker db={db} userId={user.id} onKirim={kirimStiker} onTutup={() => setPanel(false)} />}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
