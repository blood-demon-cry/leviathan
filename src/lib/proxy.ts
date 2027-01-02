import { opsiCache, rekam } from '@/lib/rekam';

/** Proxy Cloudflare milik sendiri (opsional), diatur lewat CF_PROXY_URL dan CF_PROXY_SECRET. */
export function getProxyBase(): string {
  const raw = process.env.CF_PROXY_URL?.trim().replace(/\/+$/, '');
  if (!raw) return '';
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/** Langsung dulu; kalau gagal baru lewat proxy sendiri. Penolakan negara tidak diakali. */
export async function minta(url: URL, headers: Record<string, string>, revalidate: number): Promise<Response> {
  const kirim = async (tujuan: string | URL, h: Record<string, string>) => {
    const r = await fetch(tujuan, { headers: h, signal: AbortSignal.timeout(10000), ...opsiCache(revalidate) });
    await rekam(url.href, r);
    return r;
  };
  const proxy = getProxyBase();
  const lewatProxy = () => {
    const secret = process.env.CF_PROXY_SECRET?.trim();
    return kirim(`${proxy}/?url=${encodeURIComponent(url.href)}`, secret ? { 'x-proxy-key': secret } : {});
  };

  let res: Response;
  try {
    res = await kirim(url, headers);
  } catch (e) {
    if (!proxy) throw e;
    return lewatProxy();
  }
  if (res.ok || res.status === 404 || !proxy) return res;
  if ((await res.clone().text()).includes('COUNTRY NOT ALLOWED')) return res;
  return lewatProxy();
}
