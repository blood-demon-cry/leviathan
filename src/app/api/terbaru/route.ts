import { NextRequest, NextResponse } from 'next/server';
import { terbaru } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '24');
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 60) : 24;

  try {
    const data = await terbaru(limit);
    return NextResponse.json(
      { hasil: data },
      { headers: { 'Cache-Control': 's-maxage=180, stale-while-revalidate=300' } }
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil komik terbaru';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}