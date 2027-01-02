import { NextRequest, NextResponse } from 'next/server';
import { project } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const n = Number(req.nextUrl.searchParams.get('page') || '1');
  const page = Number.isInteger(n) && n > 0 ? n : 1;

  try {
    const data = await project(page);
    // Kalau ada server yang gagal, jangan disimpan di cache supaya cepat pulih.
    const cache = data.gagal.length ? 'no-store' : 's-maxage=180, stale-while-revalidate=300';
    return NextResponse.json(data, { headers: { 'Cache-Control': cache } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil project';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
