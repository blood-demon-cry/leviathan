'use client';

import { useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSuperAdmin } from '@/lib/useSuperAdmin';
import type { ChapterData, ComicDetail } from '@/types/comic';
import type { Rekaman } from '@/lib/rekam';

interface Hasil {
  jenis: 'komik' | 'chapter';
  source: string;
  slug: string;
  hasil: ComicDetail | ChapterData | null;
  error: string;
  mentah: Rekaman[];
}

const KOTAK = 'rounded-2xl border border-border bg-surface p-3';
const TOMBOL = 'rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-text';
const KODE = 'max-h-[60vh] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-bg p-2 text-[11px] text-text';

/** Isian yang jadi data kartu. Yang kosong ditandai supaya langsung kelihatan. */
function ringkasan(d: ComicDetail | ChapterData): Array<[string, string]> {
  if ('gambar' in d) {
    return [
      ['Judul chapter', d.judul],
      ['Jumlah gambar', d.totalGambar ? String(d.totalGambar) : ''],
      ['Sebelumnya', d.prev?.slug || ''],
      ['Berikutnya', d.next?.slug || ''],
    ];
  }
  return [
    ['Judul', d.judul],
    ['Chapter terbaru', d.chapters[0]?.judul || ''],
    ['Waktu rilis', d.chapters[0]?.update || ''],
    ['Jumlah chapter', d.totalChapter ? String(d.totalChapter) : ''],
    ['Sampul', d.cover],
    ['Tipe', d.tipe],
    ['Status', d.status],
    ['Genre', d.genres.map((g) => g.nama).join(', ')],
  ];
}

/** Cadangan untuk browser yang menolak navigator.clipboard. */
async function keClipboard(teks: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch {
    const kotak = document.createElement('textarea');
    kotak.value = teks;
    kotak.setAttribute('readonly', '');
    kotak.style.position = 'fixed';
    kotak.style.opacity = '0';
    document.body.appendChild(kotak);
    kotak.select();
    const ok = document.execCommand('copy');
    kotak.remove();
    return ok;
  }
}

/** Semua hasil dalam satu teks, tinggal tempel ke chat. */
function laporan(data: Hasil): string {
  return [
    `${data.jenis} ${data.source}/${data.slug}`,
    data.error && `Error: ${data.error}`,
    data.hasil && ringkasan(data.hasil).map(([nama, nilai]) => `${nama}: ${nilai || 'kosong'}`).join('\n'),
    data.hasil && `--- JSON hasil scraper ---\n${JSON.stringify(data.hasil, null, 2)}`,
    ...data.mentah.map((m, i) => `--- Asli ${i + 1}: HTTP ${m.status} ${m.url} ---\n${m.isi}`),
  ].filter(Boolean).join('\n\n');
}

function Salin({ teks, nama = 'Salin' }: { teks: string; nama?: string }) {
  const [label, setLabel] = useState(nama);
  return (
    <button
      type="button"
      className={TOMBOL}
      onClick={() => {
        void keClipboard(teks).then((ok) => {
          setLabel(ok ? 'Tersalin' : 'Gagal');
          setTimeout(() => setLabel(nama), 2000);
        });
      }}
    >
      {label}
    </button>
  );
}

export default function CekPage() {
  const { admin, ready } = useSuperAdmin();
  const [url, setUrl] = useState('');
  const [data, setData] = useState<Hasil | null>(null);
  const [info, setInfo] = useState('');
  const [sibuk, setSibuk] = useState(false);

  const cek = async () => {
    setSibuk(true);
    setData(null);
    setInfo('Mengambil dari sumber…');
    try {
      const token = (await getSupabaseBrowserClient()?.auth.getSession())?.data.session?.access_token;
      const res = await fetch(`/api/admin/cek?${new URLSearchParams({ url })}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: 'no-store',
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setData(body as Hasil);
      setInfo('');
    } catch (e) {
      setInfo(e instanceof Error ? e.message : 'Gagal memuat');
    } finally {
      setSibuk(false);
    }
  };

  if (!ready) return null;
  if (!admin) return <p className="py-16 text-center text-sm text-muted">Khusus super admin.</p>;

  const json = data?.hasil ? JSON.stringify(data.hasil, null, 2) : '';

  return (
    <div className="space-y-3">
      <h1 className="text-base font-bold text-text">Cek output sumber</h1>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void cek();
        }}
      >
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Tempel link komik atau chapter"
          className="min-w-0 flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
        />
        <button type="submit" disabled={sibuk || !url.trim()} className={`${TOMBOL} disabled:opacity-50`}>
          Cek
        </button>
      </form>
      {info && <p className="text-xs text-muted">{info}</p>}

      {data && (
        <div key={`${data.jenis}-${data.source}-${data.slug}`} className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Salin nama="Salin semua" teks={laporan(data)} />
            {json && <Salin nama="Salin JSON" teks={json} />}
            {data.mentah[0] && <Salin nama="Salin asli 1" teks={data.mentah[0].isi} />}
          </div>
          <div className={`${KOTAK} space-y-1 text-xs`}>
            <p className="break-all text-muted">{data.jenis} · {data.source} · {data.slug}</p>
            {data.error && <p className="font-semibold text-red-500">{data.error}</p>}
            {data.hasil && ringkasan(data.hasil).map(([nama, nilai]) => (
              <p key={nama} className="break-all text-text">
                <span className="text-muted">{nama}: </span>
                {nilai || <span className="font-semibold text-red-500">kosong</span>}
              </p>
            ))}
          </div>

          {json && (
            <details className={KOTAK}>
              <summary className="cursor-pointer text-sm font-semibold text-text">JSON hasil scraper</summary>
              <div className="mt-2 space-y-2">
                <Salin teks={json} />
                <pre className={KODE}>{json}</pre>
              </div>
            </details>
          )}

          {data.mentah.map((m, i) => (
            <details key={`${data.slug}-${i}`} className={KOTAK}>
              <summary className="cursor-pointer break-all text-xs text-text">
                <span className="font-semibold">Asli {i + 1}: {m.tipe.includes('json') ? 'JSON' : 'HTML'} · HTTP {m.status}</span>
                <br />
                <span className="text-muted">{m.url}</span>
              </summary>
              <div className="mt-2 space-y-2">
                <Salin teks={m.isi} />
                {m.ukuran > m.isi.length && <p className="text-xs text-muted">Dipotong: {m.isi.length} dari {m.ukuran} karakter.</p>}
                <pre className={KODE}>{m.isi}</pre>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
