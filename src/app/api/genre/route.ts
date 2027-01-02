import { NextRequest, NextResponse } from 'next/server';
import { genre } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug') || '';
  const source = req.nextUrl.searchParams.get('source') || 'komikcast';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || '1') || 1);
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '24');
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 60) : 24;

  if (!slug) {
    return NextResponse.json({ error: 'Parameter slug wajib diisi' }, { status: 400 });
  }

  try {
    const data = await genre(slug, { source, page, limit });
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil komik per genre';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}