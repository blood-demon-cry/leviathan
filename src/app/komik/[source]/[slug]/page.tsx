import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { detail } from '@/lib/scraper';
import { TidakTersedia } from '@/lib/blacklist';
import { TidakTersediaView } from '@/components/komik/TidakTersediaView';
import { CoverImage } from '@/components/komik/CoverImage';
import { DetailActions } from '@/components/komik/DetailActions';
import { ChapterList } from '@/components/komik/ChapterList';
import type { ComicDetail } from '@/types/comic';

export const revalidate = 300;

export default async function ComicDetailPage({
  params,
}: {
  params: Promise<{ source: string; slug: string }>;
}) {
  const { source, slug } = await params;
  const decodedSource = decodeURIComponent(source);
  const decodedSlug = decodeURIComponent(slug);

  let comic: ComicDetail | null = null;
  let errorMsg = '';
  let gagal: unknown;

  try {
    comic = await detail(decodedSource, decodedSlug);
  } catch (e) {
    gagal = e;
    errorMsg = e instanceof Error ? e.message : 'Gagal memuat detail komik.';
  }

  if (gagal instanceof TidakTersedia) return <TidakTersediaView kunci={`${decodedSource}/${decodedSlug}`} />;
  if (/tidak ditemukan/.test(errorMsg)) return <TidakTersediaView />;

  if (!comic) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
        <p className="text-base font-semibold text-text">
          Komik gagal dimuat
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

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali
      </Link>

      {/* Hero Detail */}
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="fx-ambient w-44 shrink-0 overflow-hidden rounded-2xl border border-primary/40 bg-surface-elevated shadow-[0_0_24px_rgb(var(--primary)/0.2)] sm:w-48">
          <CoverImage
            src={comic.cover}
            judul={comic.judul}
            className="aspect-[3/4] w-full object-cover"
          />
        </div>

        <div className="w-full min-w-0 flex-1 space-y-4 text-center sm:text-left">
          <div>
            <h1 className="text-xl font-bold leading-snug text-text sm:text-2xl">
              {comic.judul}
            </h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs sm:justify-start">
              {comic.tipe && (
                <span className="rounded-full border border-primary/40 bg-primary/20 px-2.5 py-0.5 font-semibold text-primary-light">
                  {comic.tipe}
                </span>
              )}
              {comic.status && (
                <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-muted">
                  {comic.status}
                </span>
              )}
            </div>
            {comic.penulis && (
              <p className="mt-2 text-xs text-muted">
                Penulis: <span className="text-text">{comic.penulis}</span>
              </p>
            )}
          </div>

          <DetailActions comic={comic} />

          {comic.sinopsis && (
            <div className="rounded-2xl border border-border bg-surface p-3.5 text-left">
              <p className="whitespace-pre-line text-sm leading-relaxed text-text/90">
                {comic.sinopsis}
              </p>
            </div>
          )}

          {comic.genres.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {comic.genres.map((g) => (
                <span
                  key={g.slug}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-muted"
                >
                  {g.nama}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Daftar Chapter */}
      <ChapterList
        source={comic.source}
        comicSlug={comic.slug}
        chapters={comic.chapters}
        comicTitle={comic.judul}
        comicCover={comic.cover}
        comicType={comic.tipe}
      />
    </div>
  );
}