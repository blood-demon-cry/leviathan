'use client';

import { useEffect, useState } from 'react';
import { ReaderClient } from '@/components/reader/ReaderClient';
import { daftarUnduhan, dataUnduhan, type Unduhan } from '@/lib/offline';
import type { ChapterData } from '@/types/comic';

type Isi = { info: Unduhan; data: ChapterData; semua: Unduhan[] } | 'kosong' | null;

export default function BacaOfflinePage() {
  const [isi, setIsi] = useState<Isi>(null);

  useEffect(() => {
    const cari = decodeURIComponent(new URLSearchParams(location.search).get('c') || '');
    const semua = daftarUnduhan();
    const info = semua.find((u) => decodeURIComponent(u.href) === cari);
    if (!info) return setIsi('kosong');
    dataUnduhan(info.href)
      .then((data) => setIsi(data ? { info, data, semua } : 'kosong'))
      .catch(() => setIsi('kosong'));
  }, []);

  if (!isi) return null;
  if (isi === 'kosong') {
    return (
      <div className="px-6 py-24 text-center">
        <p className="text-base font-semibold text-text">Chapter ini belum diunduh</p>
        <p className="mt-1 text-sm text-muted">Sambungkan internet, atau pilih chapter yang sudah diunduh.</p>
        <a href="/unduhan" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white">Lihat unduhan</a>
      </div>
    );
  }

  const { info, data, semua } = isi;
  return (
    <ReaderClient
      chapterData={data}
      comicTitle={info.comicTitle}
      comicSlug={info.comicSlug}
      comicCover={info.comicCover}
      comicType={info.comicType}
      chapters={semua
        .filter((u) => u.source === info.source && u.comicSlug === info.comicSlug)
        .sort((a, b) => b.chapterTitle.localeCompare(a.chapterTitle, 'id', { numeric: true }))
        .map((u) => ({ slug: u.chapterSlug, judul: u.chapterTitle, chapter: u.chapterTitle, update: '', url: '' }))}
    />
  );
}
