import { NextRequest, NextResponse } from 'next/server';
import { toPublicUrl } from '@/lib/safeUrl';
import { ambilCover, simpanCover } from '@/lib/coverStore';
import { SHINIGAMI_REFERER } from '@/lib/shinigami';
import { HATSU_REFERER } from '@/lib/hatsu';
import { SIIKOMIK_REFERER } from '@/lib/siikomik';
import { MANGADEX_REFERER } from '@/lib/mangadex';
import { KOMIKCAST_REFERER } from '@/lib/komikcast';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const MAX_REDIRECTS = 3;

/** Cache pendek (1 hari) supaya cover yang diperbarui di penyimpanan ikut tampil. */
const CACHE_COVER = 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400';

/** Sumber yang CDN gambarnya minta Referer situs asal. Daftar tetap, bukan dari input. */
const REFERER: Record<string, string> = {
  mgkomik: 'https://one.mgkomik.to/',
  shinigami: SHINIGAMI_REFERER,
  hatsu: HATSU_REFERER,
  siikomik: SIIKOMIK_REFERER,
  mangadex: MANGADEX_REFERER,
  komikcast: KOMIKCAST_REFERER,
};

/** Redirect diikuti manual supaya tiap lompatan ikut divalidasi. */
async function fetchImage(start: URL, referer?: string): Promise<Response | null> {
  let url = start;
  const signal = AbortSignal.timeout(10000);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const res = await fetch(url, {
      headers: {
        // MangaDex menolak User-Agent yang menyamar sebagai browser.
        'User-Agent': url.hostname.endsWith('mangadex.org') ? 'Leviathan/1.0' : UA,
        Referer: referer || `${url.origin}/`,
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      redirect: 'manual',
      signal,
    });
    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return res;
    const next = await toPublicUrl(location, url);
    if (!next) return null;
    url = next;
  }
  return null;
}

export async function GET(req: NextRequest) {
  // Tolak situs lain yang menumpang proxy ini. Bukan pengaman terhadap bot/curl.
  if (req.headers.get('sec-fetch-site') === 'cross-site' && req.headers.get('sec-fetch-dest') === 'image') {
    return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 403 });
  }
  const rawUrl = req.nextUrl.searchParams.get('u');
  if (!rawUrl) {
    return NextResponse.json({ error: 'Parameter u wajib diisi' }, { status: 400 });
  }

  const parsed = await toPublicUrl(rawUrl);
  if (!parsed) {
    return NextResponse.json({ error: 'URL tidak valid' }, { status: 400 });
  }

  const cover = req.nextUrl.searchParams.get('c') === '1';
  const simpanan = cover ? await ambilCover(parsed.href) : null;
  const dariSimpanan = (data: Blob) =>
    new NextResponse(data, {
      headers: {
        'Content-Type': data.type || 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': CACHE_COVER,
      },
    });
  if (simpanan && !simpanan.basi) return dariSimpanan(simpanan.data);

  try {
    const res = await fetchImage(parsed, REFERER[req.nextUrl.searchParams.get('s') || '']);
    // Sumber gagal saat diperbarui: pakai cover lama
    if (simpanan && !res?.ok) return dariSimpanan(simpanan.data);
    if (!res) {
      return NextResponse.json({ error: 'Redirect tidak diizinkan' }, { status: 502 });
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: `Gagal ambil gambar: HTTP ${res.status}` },
        { status: res.status }
      );
    }

    const contentType = res.headers.get('content-type') || 'image/jpeg';
    // SVG ditolak: bisa berisi script dan akan jalan di origin kita
    if (!contentType.startsWith('image/') || contentType.includes('svg')) {
      return NextResponse.json(
        { error: 'Response bukan gambar' },
        { status: 415 }
      );
    }

    let body: ReadableStream | ArrayBuffer | null = res.body;
    // Hanya permintaan dari situs sendiri yang boleh mengisi penyimpanan
    if (cover && req.headers.get('sec-fetch-site') === 'same-origin') {
      body = await res.arrayBuffer();
      await simpanCover(parsed.href, body, contentType);
    }

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': cover
          ? CACHE_COVER
          : 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (e) {
    if (simpanan) return dariSimpanan(simpanan.data);
    const msg = e instanceof Error ? e.message : 'Gagal memproses gambar';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}