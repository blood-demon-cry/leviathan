import { NextRequest, NextResponse } from 'next/server';
import { search } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q') || '';
  const source = req.nextUrl.searchParams.get('source') || undefined;
  const limitParam = Number(req.nextUrl.searchParams.get('limit') || '60');
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 100) : 60;

  if (!q.trim()) {
    return NextResponse.json({ error: 'Parameter q wajib diisi' }, { status: 400 });
  }

  try {
    const data = await search(q, { source, limit });
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=120, stale-while-revalidate=300' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Pencarian gagal';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}