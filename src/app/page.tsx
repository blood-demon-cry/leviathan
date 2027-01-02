import { FeaturedCarousel } from '@/components/komik/FeaturedCarousel';
import { HomeTabs } from '@/components/komik/HomeTabs';
import { home } from '@/lib/scraper';
import type { HomeResponse } from '@/types/comic';

export const revalidate = 300;

export default async function HomePage() {
  let data: HomeResponse | null = null;
  let errorMsg = '';

  try {
    data = await home(16);
  } catch (e) {
    errorMsg = e instanceof Error ? e.message : 'Gagal memuat data komik.';
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-16 text-center">
        <p className="text-base font-semibold text-text">
          Gagal memuat halaman utama
        </p>
        <p className="mt-1.5 text-sm text-muted">{errorMsg}</p>
        <a
          href="/"
          className="mt-4 rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          Coba Lagi
        </a>
      </div>
    );
  }

  const featured =
    data.projectUpdate.length > 0 ? data.projectUpdate : data.update;

  return (
    <div className="space-y-6">
      <FeaturedCarousel items={featured} />
      <HomeTabs data={data} />
    </div>
  );
}