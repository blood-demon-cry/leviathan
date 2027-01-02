import { NextRequest, NextResponse } from 'next/server';
import { home } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '12');
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 30) : 12;

  try {
    const data = await home(limit);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil data home';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}