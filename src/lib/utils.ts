export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function buildDetailHref(source: string, slug: string): string {
  return `/komik/${encodeURIComponent(source)}/${encodeURIComponent(slug)}`;
}

export function buildChapterHref(source: string, chapterSlug: string): string {
  return `/chapter/${encodeURIComponent(source)}/${chapterSlug
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
}

export function formatRelativeTime(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)} minggu lalu`;
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}