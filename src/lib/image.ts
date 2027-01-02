export function getProxiedImageUrl(src?: string): string {
  if (!src) return '';
  if (src.startsWith('/api/image?')) return src;
  if (!/^https?:\/\//i.test(src)) return src;
  return `/api/image?u=${encodeURIComponent(src)}`;
}