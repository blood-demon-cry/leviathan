'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BookOpenCheck, Bug, ChevronDown, FolderOpen, Lock, Server, SlidersHorizontal, Trophy, UserCog, X } from 'lucide-react';
import { useSuperAdmin } from '@/lib/useSuperAdmin';
import { SERVERS, serverAktif } from '@/lib/servers';

// Home, Komik, Pustaka, Komunitas, Profil sudah ada di nav bawah: jangan diulang di sini.
const UTAMA = [
  { href: '/project', label: 'Project', icon: FolderOpen },
  { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { href: '/panduan', label: 'Qi & Panduan', icon: BookOpenCheck },
];

const LAINNYA = [
  { href: '/pengaturan', label: 'Pengaturan', icon: SlidersHorizontal },
  { href: '/akun', label: 'Pengaturan Akun', icon: UserCog },
];

// Hanya tampil untuk super admin. Izinnya dicek ulang di server.
const ADMIN = [{ href: '/cek', label: 'Cek Output', icon: Bug }];

const TIPE = [
  { value: 'manga', label: '🇯🇵 Manga' },
  { value: 'manhwa', label: '🇰🇷 Manhwa' },
  { value: 'manhua', label: '🇨🇳 Manhua' },
];

const JUDUL = 'px-3 pb-2 pt-5 text-[0.6875rem] font-semibold uppercase tracking-widest text-muted';

export function SideMenu({ onClose }: { onClose: () => void }) {
  const { admin } = useSuperAdmin();
  const [bukaServer, setBukaServer] = useState(false);
  const [aktif, setAktif] = useState('');
  const [infoGembok, setInfoGembok] = useState(false);
  useEffect(() => setAktif(serverAktif(new URLSearchParams(location.search).get('source'))), []);

  useEffect(() => {
    const lama = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = lama;
      window.removeEventListener('keydown', esc);
    };
  }, [onClose]);

  const baris = ({ href, label, icon: Icon }: (typeof UTAMA)[number]) => (
    <Link
      key={href}
      href={href}
      onClick={onClose}
      className="flex items-center gap-4 rounded-xl px-3 py-3 text-sm font-medium text-text hover:bg-bg"
    >
      <Icon className="h-5 w-5 text-muted" />
      {label}
    </Link>
  );

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Tutup menu" onClick={onClose} className="absolute inset-0 bg-black/60" />
      <aside className="relative flex h-full w-[85%] max-w-xs flex-col border-r border-border bg-surface">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <span className="text-lg font-bold tracking-wide text-text">Leviathan</span>
          <button type="button" aria-label="Tutup" onClick={onClose} className="text-muted hover:text-text">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto overscroll-contain p-2 pb-8">
          {UTAMA.map(baris)}

          <button
            type="button"
            aria-expanded={bukaServer}
            onClick={() => setBukaServer((v) => !v)}
            className="flex w-full items-center gap-4 rounded-xl px-3 py-3 text-sm font-medium text-text hover:bg-bg"
          >
            <Server className="h-5 w-5 text-muted" />
            Server
            <span className="ml-auto text-xs text-muted">{SERVERS.find((s) => s.value === aktif)?.label}</span>
            <ChevronDown className={`h-4 w-4 text-muted transition-transform ${bukaServer ? 'rotate-180' : ''}`} />
          </button>
          {bukaServer && (
            <div className="grid grid-cols-2 gap-2 px-1 pb-1">
              {SERVERS.map((s) => (
                <Link
                  key={s.value}
                  href={`/komik?source=${s.value}`}
                  onClick={() => { serverAktif(s.value); onClose(); }}
                  aria-current={aktif === s.value ? 'true' : undefined}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium ${aktif === s.value ? 'border-primary bg-primary text-white' : 'border-border bg-bg text-text'}`}
                >
                  {s.label}
                </Link>
              ))}
              {/* Server digembok: hanya super_admin yang diteruskan ke /blacklist. */}
              {admin ? (
                <Link href="/blacklist" onClick={onClose} className="flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-muted">
                  <Lock className="h-3.5 w-3.5" /> Blacklist
                </Link>
              ) : (
                <button type="button" onClick={() => setInfoGembok(true)} className="flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3 py-2.5 text-sm text-muted opacity-70">
                  <Lock className="h-3.5 w-3.5" /> Blacklist
                </button>
              )}
              {infoGembok && (
                <p role="alert" className="col-span-2 text-xs text-muted">Server Blacklist digembok. Komik di dalamnya tidak tersedia untuk umum.</p>
              )}
            </div>
          )}

          <p className={JUDUL}>Tipe</p>
          <div className="grid grid-cols-2 gap-2 px-1">
            {TIPE.map((t) => (
              <Link
                key={t.value}
                href={`/komik?tipe=${t.value}`}
                onClick={onClose}
                className="rounded-xl border border-border bg-bg px-3 py-3 text-sm font-medium text-text"
              >
                {t.label}
              </Link>
            ))}
          </div>

          <p className={JUDUL}>Lainnya</p>
          {LAINNYA.map(baris)}

          {admin && (
            <>
              <p className={JUDUL}>Super Admin</p>
              {ADMIN.map(baris)}
            </>
          )}
        </nav>
      </aside>
    </div>
  );
}
