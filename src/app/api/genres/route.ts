import { NextRequest, NextResponse } from 'next/server';
import { genreList } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get('source') || 'komikcast';

  try {
    const data = await genreList(source);
    return NextResponse.json(
      { source, genres: data },
      { headers: { 'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400' } }
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil daftar genre';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}