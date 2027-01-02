import Link from 'next/link';
import { chapter, detail } from '@/lib/scraper';
import { TidakTersedia } from '@/lib/blacklist';
import { TidakTersediaView } from '@/components/komik/TidakTersediaView';
import { ReaderClient } from '@/components/reader/ReaderClient';
import type { ChapterData, ComicDetail } from '@/types/comic';

export const revalidate = 600;

export default async function ChapterReaderPage({
  params,
}: {
  params: Promise<{ source: string; slug: string[] }>;
}) {
  const { source, slug } = await params;
  const decodedSource = decodeURIComponent(source);
  const fullSlug = slug.map((s) => decodeURIComponent(s)).join('/');

  let chapterData: ChapterData | null = null;
  let errorMsg = '';
  let gagal: unknown;

  try {
    chapterData = await chapter(decodedSource, fullSlug);
  } catch (e) {
    gagal = e;
    errorMsg = e instanceof Error ? e.message : 'Gagal memuat chapter.';
  }

  if (gagal instanceof TidakTersedia || /tidak ditemukan/.test(errorMsg)) return <TidakTersediaView />;

  if (!chapterData) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
        <p className="text-base font-semibold text-text">
          Chapter gagal dimuat
        </p>
        <p className="mt-1.5 text-sm text-muted">{errorMsg}</p>
        <Link
          href="/komik"
          className="mt-4 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          Balik ke Daftar Komik
        </Link>
      </div>
    );
  }

  // Ambil metadata komik & list chapter (non-blocking kalau gagal)
  let comicDetail: ComicDetail | null = null;
  const guessSlug = chapterData.komik || fullSlug.split('/')[0];
  try {
    comicDetail = await detail(decodedSource, guessSlug);
  } catch (e) {
    // Reader Ryu/MGKomik tidak membawa genre, jadi ikut keputusan halaman detail.
    if (e instanceof TidakTersedia) return <TidakTersediaView kunci={`${decodedSource}/${guessSlug}`} />;
    comicDetail = null;
  }

  return (
    <ReaderClient
      key={`${decodedSource}/${fullSlug}`}
      chapterData={chapterData}
      comicTitle={comicDetail?.judul || guessSlug.replace(/-/g, ' ')}
      comicSlug={comicDetail?.slug || guessSlug}
      comicCover={comicDetail?.cover || ''}
      comicType={comicDetail?.tipe}
      chapters={comicDetail?.chapters || []}
    />
  );
}