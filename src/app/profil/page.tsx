'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Bookmark, History, List, SlidersHorizontal, Trash2 } from 'lucide-react';
import { ProfileHub } from '@/components/profil/ProfileHub';
import { AccountCard } from '@/components/profil/AccountCard';
import { useSession } from '@/lib/useSession';
import {
  clearAllLibraryData,
  DEFAULT_READER_SETTINGS,
  getBookmarks,
  getHistory,
  getQueue,
  getReaderSettings,
  saveReaderSettings,
  type AutoScrollSpeed,
  type InfinityDelay,
  type ReaderSettings,
} from '@/lib/storage';

export default function ProfilPage() {
  const { user } = useSession();
  const [mounted, setMounted] = useState(false);
  const [counts, setCounts] = useState({
    riwayat: 0,
    bookmark: 0,
    antrean: 0,
  });
  const [settings, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const syncLocalState = useCallback(() => {
    setCounts({
      riwayat: getHistory().length,
      bookmark: getBookmarks().length,
      antrean: getQueue().length,
    });
    setSettings(getReaderSettings());
  }, []);

  useEffect(() => {
    syncLocalState();
    setMounted(true);
  }, [syncLocalState]);

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReaderSettings(next);
      return next;
    });
  };

  const handleResetData = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    clearAllLibraryData();
    setCounts({ riwayat: 0, bookmark: 0, antrean: 0 });
    setConfirmReset(false);
  };

  return (
    <div className="space-y-5">
      <ProfileHub />

      {/* Statistik Real dari localStorage */}
      <div className="grid grid-cols-3 gap-2.5">
        <Link
          href="/pustaka"
          className="rounded-2xl border border-border bg-surface p-3.5 text-center transition hover:border-primary/40"
        >
          <History className="mx-auto h-4 w-4 text-primary-light" />
          <p className="mt-1.5 text-xl font-bold text-text">
            {mounted ? counts.riwayat : 0}
          </p>
          <p className="text-[0.6875rem] text-muted">Riwayat</p>
        </Link>

        <Link
          href="/pustaka"
          className="rounded-2xl border border-border bg-surface p-3.5 text-center transition hover:border-primary/40"
        >
          <Bookmark className="mx-auto h-4 w-4 text-primary-light" />
          <p className="mt-1.5 text-xl font-bold text-text">
            {mounted ? counts.bookmark : 0}
          </p>
          <p className="text-[0.6875rem] text-muted">Bookmark</p>
        </Link>

        <Link
          href="/pustaka"
          className="rounded-2xl border border-border bg-surface p-3.5 text-center transition hover:border-primary/40"
        >
          <List className="mx-auto h-4 w-4 text-primary-light" />
          <p className="mt-1.5 text-xl font-bold text-text">
            {mounted ? counts.antrean : 0}
          </p>
          <p className="text-[0.6875rem] text-muted">Antrean</p>
        </Link>
      </div>

      {/* Pengaturan Default Reader */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary-light" />
          <h2 className="text-sm font-bold text-text">
            Pengaturan Default Reader
          </h2>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-muted">Mode Baca</p>
          <div className="grid grid-cols-2 gap-2">
            {(['gulir', 'halaman'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => updateSettings({ mode: m })}
                className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                  settings.mode === m
                    ? 'border-primary bg-primary text-white'
                    : 'border-border bg-bg text-muted hover:text-text'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-muted">
            Kecepatan Autoscroll
          </p>
          <div className="grid grid-cols-4 gap-2">
            {(['lambat', 'normal', 'cepat', 'kilat'] as AutoScrollSpeed[]).map(
              (sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => updateSettings({ autoScrollSpeed: sp })}
                  className={`rounded-xl border py-2 text-xs font-semibold capitalize transition ${
                    settings.autoScrollSpeed === sp
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-bg text-muted hover:text-text'
                  }`}
                >
                  {sp}
                </button>
              )
            )}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-text">Infinity Chapter</p>
              <p className="text-xs text-muted">
                Otomatis lanjut ke chapter berikutnya
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSettings({ infinityChapter: !settings.infinityChapter })
              }
              className={`h-6 w-11 shrink-0 rounded-full transition ${
                settings.infinityChapter ? 'bg-primary' : 'bg-border'
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                  settings.infinityChapter
                    ? 'translate-x-5'
                    : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {settings.infinityChapter && (
            <div className="grid grid-cols-3 gap-2">
              {([0, 3, 5] as InfinityDelay[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => updateSettings({ infinityDelay: d })}
                  className={`rounded-xl border py-1.5 text-xs font-semibold transition ${
                    settings.infinityDelay === d
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-bg text-muted hover:text-text'
                  }`}
                >
                  {d === 0 ? 'Instan' : `${d} dtk`}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <div>
            <p className="text-sm font-medium text-text">Muat Halaman Ringan</p>
            <p className="text-xs text-muted">
              Lazy load semua panel biar hemat memori
            </p>
          </div>
          <button
            type="button"
            onClick={() => updateSettings({ lightMode: !settings.lightMode })}
            className={`h-6 w-11 shrink-0 rounded-full transition ${
              settings.lightMode ? 'bg-primary' : 'bg-border'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                settings.lightMode ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Backup akun via verifikasi email */}
      <Link
        href="/backup"
        className="block rounded-2xl border border-border bg-surface p-4 transition hover:border-primary/40"
      >
        <p className="text-sm font-bold text-text">Backup akun</p>
        <p className="mt-0.5 text-xs text-muted">
          Simpan atau pulihkan pustaka pakai verifikasi email.
        </p>
      </Link>

      {/* Reset Data Lokal */}
      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-text">
              Hapus Semua Data Pustaka
            </p>
            <p className="text-xs text-muted">
              Membersihkan Bookmark, Riwayat, dan Antrean di perangkat ini.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {confirmReset && (
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-muted hover:text-text"
              >
                Batal
              </button>
            )}
            <button
              type="button"
              onClick={handleResetData}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                confirmReset
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {confirmReset ? 'Yakin Hapus' : 'Reset Data'}
            </button>
          </div>
        </div>
      </section>

      {/* Email & tombol Keluar */}
      {user && <AccountCard />}
    </div>
  );
}