'use client';

import { useState } from 'react';
import { Flag, Loader2, X } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase';

const REPORT_REASONS = [
  'Halaman hilang',
  'Halaman salah / chapter salah',
  'Gambar nggak muncul',
  'Urutan halaman salah',
  'Kualitas gambar jelek',
  'Lainnya',
] as const;

interface ReportChapterDrawerProps {
  open: boolean;
  source: string;
  comicSlug: string;
  chapterSlug: string;
  subtitle: string;
  onClose: () => void;
}

export function ReportChapterDrawer({
  open,
  source,
  comicSlug,
  chapterSlug,
  subtitle,
  onClose,
}: ReportChapterDrawerProps) {
  const [reason, setReason] = useState<string>('');
  const [detail, setDetail] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) {
      setStatus({ type: 'err', text: 'Pilih alasan laporan terlebih dulu.' });
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setStatus({
        type: 'err',
        text: 'Backend laporan (Supabase) belum dikonfigurasi.',
      });
      return;
    }

    setSubmitting(true);
    setStatus(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (files.length && !userId) throw new Error('Masuk dulu untuk melampirkan screenshot.');
      const screenshots: string[] = [];
      for (const file of files) {
        const path = `${userId}/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
        const up = await supabase.storage.from('report-images').upload(path, file, { contentType: file.type });
        if (up.error) throw up.error;
        screenshots.push(path);
      }
      const { error } = await supabase.from('chapter_reports').insert({
        source,
        comic_slug: comicSlug,
        chapter_slug: chapterSlug,
        user_id: sessionData.session?.user.id ?? null,
        reason,
        detail: detail.trim() || null,
        screenshots,
        page_url: window.location.href,
        user_agent: navigator.userAgent.slice(0, 300),
      });
      if (error) throw error;

      setStatus({ type: 'ok', text: 'Laporan terkirim. Terima kasih!' });
      setReason('');
      setDetail('');
      setFiles([]);
      setTimeout(onClose, 1200);
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim laporan.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-amber-300" />
              <h2 className="text-base font-bold text-text">Laporkan Chapter</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup laporan"
              className="rounded-lg p-1 text-muted hover:bg-bg hover:text-text"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="text-xs text-muted">{subtitle}</p>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted">
              Pilih masalah <span className="text-rose-400">*</span>
            </p>
            <div className="space-y-1.5">
              {REPORT_REASONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition ${
                    reason === item
                      ? 'border-primary bg-primary/15 text-primary-light'
                      : 'border-border bg-bg text-text hover:border-primary/40'
                  }`}
                >
                  <span>{item}</span>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      reason === item
                        ? 'border-primary bg-primary'
                        : 'border-border'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-muted">
                Detail tambahan (opsional)
              </label>
              <span className="text-[0.6875rem] text-muted">
                {detail.length}/1000
              </span>
            </div>
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value.slice(0, 1000))}
              rows={3}
              placeholder="Contoh: Halaman 4 dan 5 tidak muncul..."
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs text-text placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </div>

          <div className="space-y-1 text-xs text-muted">
            <p className="font-semibold">Screenshot (opsional · {files.length}/3)</p>
            <input type="file" multiple accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const picked = Array.from(e.target.files || []);
                const ok = picked.filter((f) => f.size <= 5 * 1024 * 1024).slice(0, 3);
                setFiles(ok);
                setStatus(ok.length < picked.length ? { type: 'err', text: 'Maks. 3 gambar, 5 MB per gambar.' } : null);
              }} />
            <p>Info browser dan link halaman ini ikut terkirim otomatis.</p>
          </div>

          {status && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                status.type === 'ok'
                  ? 'border border-primary/30 bg-primary/10 text-primary-light'
                  : 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              {status.text}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Kirim Laporan
          </button>
          <a href={`mailto:?subject=${encodeURIComponent('Bug Leviathan: ' + subtitle)}`}
            className="block text-xs font-semibold text-primary-light">
            Bukan masalah konten? Laporkan bug →
          </a>
        </form>
      </div>
    </div>
  );
}