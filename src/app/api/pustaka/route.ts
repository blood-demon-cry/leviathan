import { NextRequest, NextResponse } from 'next/server';
import { pustaka } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get('source') || 'komikcast';
  const tipe = req.nextUrl.searchParams.get('tipe') || '';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || '1') || 1);
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '30');
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 60) : 30;

  if (source === 'project') {
    return NextResponse.json(
      { error: 'Source project tidak mendukung filter pustaka, gunakan genre atau search.' },
      { status: 400 }
    );
  }

  try {
    const data = await pustaka({ source, tipe, page, limit });
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil pustaka';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}