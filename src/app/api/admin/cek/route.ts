import { NextRequest, NextResponse } from 'next/server';
import { superAdmin } from '@/lib/superAdmin';
import { cekSumber, isValidSource } from '@/lib/scraper';

export const dynamic = 'force-dynamic';

// Tidak boleh tersimpan di CDN atau browser.
const kirim = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Hanya path yang dibaca, domainnya diabaikan: server tidak pernah membuka alamat dari input. */
function baca(input: string) {
  try {
    const { pathname } = new URL(input, 'https://lokal.invalid');
    const [jenis, source, ...sisa] = pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if ((jenis !== 'komik' && jenis !== 'chapter') || !source || !isValidSource(source)) return null;
    if (!sisa.length || sisa.some((x) => x === '.' || x === '..' || /[/\\?#]/.test(x))) return null;
    return { jenis: jenis as 'komik' | 'chapter', source, slug: sisa.join('/') };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!(await superAdmin(req))) return kirim({ error: 'Khusus super admin' }, 403);

  const target = baca(req.nextUrl.searchParams.get('url')?.trim() || '');
  if (!target) return kirim({ error: 'Tempel link /komik/server/slug atau /chapter/server/slug' }, 400);

  return kirim({ ...target, ...(await cekSumber(target.jenis, target.source, target.slug)) });
}
