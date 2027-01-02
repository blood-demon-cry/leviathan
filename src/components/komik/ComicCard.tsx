import { waktuKartu } from '@/lib/komikstation';
import type { ComicCardItem } from '@/types/comic';
import { SampulKomik, TautanKomik } from '@/components/komik/TautanKomik';

interface ComicCardProps {
  comic: ComicCardItem;
  badgeText?: string;
}

const TYPE_BADGE: Record<string, string> = {
  Manhwa: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  Manhua: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  Manga: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
};

export function ComicCard({ comic, badgeText }: ComicCardProps) {
  const typeClass =
    TYPE_BADGE[comic.tipe] || 'bg-primary/20 text-primary-light border-primary/30';

  return (
    <TautanKomik
      comic={comic}
      className="fx-card fx-ambient group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-primary/50"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-elevated">
        <SampulKomik
          comic={comic}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-bg via-bg/50 to-transparent" />

        {comic.tipe && (
          <span
            className={`absolute left-2 top-2 rounded-md border px-1.5 py-0.5 text-[0.625rem] font-semibold backdrop-blur-sm ${typeClass}`}
          >
            {comic.tipe}
          </span>
        )}

        {badgeText && (
          <span className="absolute right-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-[0.625rem] font-bold uppercase tracking-wide text-white shadow-[0_0_10px_rgb(var(--primary)/0.5)]">
            {badgeText}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
        <h3 className="line-clamp-2 text-[0.8125rem] font-semibold leading-snug text-text group-hover:text-primary-light">
          {comic.judul}
        </h3>

        <div className="flex flex-wrap items-center justify-between gap-x-2 rounded-lg bg-bg/70 px-2 py-1 text-[0.6875rem]">
          <span className="whitespace-nowrap font-medium text-text/90">{comic.chapterTerbaru || 'Lihat chapter'}</span>
          {waktuKartu(comic) && <span className="shrink-0 text-muted">{waktuKartu(comic)}</span>}
        </div>
      </div>
    </TautanKomik>
  );
}