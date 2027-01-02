'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { fetchBackup, restoreBackup, saveBackup, type CloudBackup } from '@/lib/cloudBackup';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

const INPUT =
  'w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-text placeholder:text-muted focus:border-primary focus:outline-none';
const BUTTON =
  'flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 py-3.5 text-sm font-bold text-neutral-900 transition disabled:opacity-50';
const LINK = 'w-full text-center text-xs text-muted hover:text-text disabled:opacity-50';

export default function BackupPage() {
  const { user, ready } = useSession();
  const db = getSupabaseBrowserClient();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // undefined = belum dicek, null = belum ada backup
  const [backup, setBackup] = useState<CloudBackup | null | undefined>(undefined);
  const [confirmSave, setConfirmSave] = useState(false);

  const run = async (task: () => Promise<string | void>) => {
    setBusy(true);
    setMsg(null);
    try {
      const text = await task();
      if (text) setMsg({ ok: true, text });
    } catch (e) {
      setMsg({ ok: false, text: (e as { message?: string }).message || 'Gagal, coba lagi.' });
    } finally {
      setBusy(false);
    }
  };

  const userId = user?.id;
  const load = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (!client || !userId) return;
    setBackup(await fetchBackup(client, userId));
  }, [userId]);

  useEffect(() => {
    setBackup(undefined);
    setConfirmSave(false);
    load().catch((e: { message?: string }) =>
      setMsg({ ok: false, text: e.message || 'Gagal mengecek backup.' }),
    );
  }, [load]);

  const sendCode = () =>
    run(async () => {
      if (!db) return;
      const { error } = await db.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/backup` },
      });
      if (error) throw error;
      setSent(true);
      return 'Email terkirim. Cek inbox/spam, lalu masukkan kodenya atau klik link di email.';
    });

  const verify = () =>
    run(async () => {
      if (!db) return;
      const { error } = await db.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
      if (error) throw error;
      setSent(false);
      setCode('');
      return 'Email terverifikasi.';
    });

  const save = () => {
    // backup lama ditimpa: minta tekan sekali lagi
    if (backup && !confirmSave) {
      setConfirmSave(true);
      return;
    }
    setConfirmSave(false);
    run(async () => {
      if (!db || !userId) return;
      await saveBackup(db, userId);
      await load();
      return 'Data di HP ini sudah disimpan ke akun.';
    });
  };

  const restore = () =>
    run(async () => {
      setConfirmSave(false);
      if (!backup) return;
      restoreBackup(backup);
      return 'Backup dipulihkan dan digabung dengan data di HP ini.';
    });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/profil" aria-label="Kembali" className="rounded-xl border border-border bg-surface p-2.5">
          <ChevronLeft className="h-5 w-5 text-amber-400" />
        </Link>
        <h1 className="text-xl font-bold text-text">Backup akun</h1>
      </div>

      {!isSupabaseConfigured ? (
        <p className="text-sm text-muted">Backup belum aktif: Supabase belum dikonfigurasi.</p>
      ) : !ready ? (
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted" />
      ) : user ? (
        <>
          <p className="text-sm text-muted">
            Akun: <span className="text-text">{user.email}</span>
          </p>
          <p className="text-xs text-muted">
            {backup === undefined
              ? 'Mengecek backup...'
              : backup
                ? `Backup terakhir ${new Date(backup.updatedAt).toLocaleString('id-ID')}: ${backup.data.bookmarks?.length ?? 0} bookmark, ${backup.data.history?.length ?? 0} riwayat, ${backup.data.queue?.length ?? 0} antrean.`
                : 'Belum ada backup di akun ini.'}
          </p>
          <button type="button" className={BUTTON} disabled={busy || !backup} onClick={restore}>
            Pulihkan ke HP ini
          </button>
          <button type="button" className={BUTTON} disabled={busy || backup === undefined} onClick={save}>
            {confirmSave ? 'Tekan lagi untuk menimpa backup lama' : 'Simpan data HP ini'}
          </button>
        </>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (sent) verify();
            else sendCode();
          }}
        >
          <input
            type="email"
            required
            autoComplete="email"
            aria-label="Email"
            placeholder="nama@email.com"
            value={email}
            disabled={sent}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
          />
          {sent ? (
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              minLength={6}
              maxLength={10}
              aria-label="Kode verifikasi"
              placeholder="Kode dari email"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className={INPUT}
            />
          ) : (
            <p className="text-xs text-muted">
              Pakai email yang sama dengan akun atau backup kamu sebelumnya.
            </p>
          )}
          <button type="submit" className={BUTTON} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {sent ? 'Verifikasi Kode' : 'Lanjut, Verifikasi Email'}
          </button>
          {sent && (
            <button
              type="button"
              className={LINK}
              disabled={busy}
              onClick={() => {
                setSent(false);
                setCode('');
                setMsg(null);
              }}
            >
              Ganti email atau kirim ulang
            </button>
          )}
        </form>
      )}

      {msg && <p className={`text-xs ${msg.ok ? 'text-primary-light' : 'text-rose-300'}`}>{msg.text}</p>}
    </div>
  );
}
