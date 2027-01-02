import { waktuKartu } from '@/lib/komikstation';
import type { ComicCardItem } from '@/types/comic';
import { SampulKomik, TautanKomik } from '@/components/komik/TautanKomik';

interface ComicListCardProps {
  comic: ComicCardItem;
}

export function ComicListCard({ comic }: ComicListCardProps) {
  return (
    <TautanKomik
      comic={comic}
      className="fx-card fx-ambient group relative flex gap-3 rounded-2xl border border-border bg-surface p-2.5 transition hover:border-primary/50"
    >
      <div className="relative h-28 w-20 shrink-0 overflow-hidden rounded-xl bg-surface-elevated">
        <SampulKomik
          comic={comic}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-text group-hover:text-primary-light">
            {comic.judul}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted">
            {comic.tipe && (
              <span className="rounded bg-primary/15 px-1.5 py-0.5 font-medium text-primary-light">
                {comic.tipe}
              </span>
            )}
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[0.6875rem]">
          <span className="font-medium text-primary-light">
            {comic.chapterTerbaru || 'Lihat komik'}
          </span>
          {waktuKartu(comic) && <span className="text-muted">{waktuKartu(comic)}</span>}
        </div>
      </div>
    </TautanKomik>
  );
}