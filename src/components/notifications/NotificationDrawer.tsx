'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { getBookmarks } from '@/lib/storage';
import { buildChapterHref, buildDetailHref } from '@/lib/utils';
import { titleKey } from '@/lib/dedupe';
import type { ComicCardItem } from '@/types/comic';

type Tab = 'semua' | 'komik' | 'komunitas' | 'akun';
type Notif = { id: string; kind: Tab; title: string; body: string; href: string; read: boolean };
const SEEN = 'leviathan:notif-seen';

export function NotificationDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useSession();
  const [tab, setTab] = useState<Tab>('semua');
  const [items, setItems] = useState<Notif[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setMsg('');
    const load = async () => {
      let seen: string[] = [];
      try { seen = JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch {}
      const res = await fetch('/api/terbaru').then((r) => (r.ok ? r.json() : [])).catch(() => []);
      const list: ComicCardItem[] = Array.isArray(res) ? res : res.hasil ?? [];
      // Cocokkan juga lewat judul: versi yang tampil bisa pindah ke sumber lain.
      const saved = new Set(getBookmarks().flatMap((b) => [`${b.source}/${b.slug}`, titleKey(b.judul)]).filter(Boolean));
      const komik: Notif[] = list.filter((c) => saved.has(`${c.source}/${c.slug}`) || saved.has(titleKey(c.judul))).map((c) => {
        const id = `${c.source}/${c.slug}/${c.chapterTerbaru}`;
        return { id, kind: 'komik', title: c.judul, body: c.chapterTerbaru || 'Chapter baru', href: buildDetailHref(c.source, c.slug), read: seen.includes(id) };
      });
      const db = getSupabaseBrowserClient();
      const { data } = db && user
        ? await db.from('notifications').select('*').order('created_at', { ascending: false }).limit(40)
        : { data: null };
      const mine: Notif[] = (data ?? []).map((n) => ({
        id: n.id, kind: n.kind, title: n.title, body: n.body, read: n.is_read,
        href: n.chapter_slug ? buildChapterHref(n.source, n.chapter_slug) : n.href || '/',
      }));
      // Judul yang sudah dikabari server tidak ditampilkan dua kali
      const dariServer = new Set(mine.filter((n) => n.kind === 'komik').map((n) => titleKey(n.title)));
      setItems([...mine, ...komik.filter((n) => !dariServer.has(titleKey(n.title)))]);
    };
    load();
  }, [open, user]);

  if (!open) return null;

  const mark = async (targets: Notif[]) => {
    const ids = new Set(targets.map((t) => t.id));
    setItems((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, read: true } : n)));
    try {
      const old: string[] = JSON.parse(localStorage.getItem(SEEN) || '[]');
      const komik = targets.filter((t) => t.kind === 'komik' && t.id.includes('/')).map((t) => t.id);
      localStorage.setItem(SEEN, JSON.stringify([...new Set([...komik, ...old])].slice(0, 200)));
    } catch {}
    const dbIds = targets.filter((t) => !t.id.includes('/')).map((t) => t.id); // id lokal selalu berisi "/"
    if (dbIds.length) await getSupabaseBrowserClient()?.from('notifications').update({ is_read: true }).in('id', dbIds);
  };

  const enablePush = async () => {
    const db = getSupabaseBrowserClient();
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!db || !user) return setMsg('Masuk dulu.');
    if (!key || !('PushManager' in window)) return setMsg('Push belum tersedia di sini.');
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setMsg('Izin notifikasi ditolak.');
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const { error } = await db.rpc('save_push', { s: sub.toJSON() });
      setMsg(error ? error.message : 'Notifikasi push aktif.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const visible = items.filter((n) => tab === 'semua' || n.kind === tab);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={onClose}>
      <div className="flex max-h-[82vh] w-full max-w-md flex-col gap-3 rounded-t-3xl border border-border bg-surface p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-text">Notifikasi</h2>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => mark(visible)} className="text-xs text-primary-light">Tandai dibaca</button>
            <button type="button" onClick={onClose} aria-label="Tutup"><X className="h-5 w-5 text-muted" /></button>
          </div>
        </div>
        <div className="flex gap-1.5">
          {(['semua', 'komik', 'komunitas', 'akun'] as Tab[]).map((t) => {
            const unread = items.filter((n) => !n.read && (t === 'semua' || n.kind === t)).length;
            return (
              <button key={t} type="button" onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-primary text-white' : 'bg-bg text-muted'}`}>
                {t} {unread || ''}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={enablePush} className="rounded-xl border border-border py-2 text-xs text-text">Aktifkan notifikasi push</button>
        {msg && <p className="text-xs text-primary-light">{msg}</p>}
        <div className="space-y-2 overflow-y-auto">
          {visible.map((n) => (
            <Link key={n.id} href={n.href} onClick={() => { mark([n]); onClose(); }}
              className={`block rounded-xl border p-3 ${n.read ? 'border-border opacity-60' : 'border-primary/40 bg-bg'}`}>
              <p className="text-xs font-semibold text-text">{n.title}</p>
              <p className="line-clamp-2 text-[0.6875rem] text-muted">{n.body}</p>
            </Link>
          ))}
          {!visible.length && <p className="py-8 text-center text-xs text-muted">Belum ada notifikasi.</p>}
        </div>
      </div>
    </div>
  );
}
