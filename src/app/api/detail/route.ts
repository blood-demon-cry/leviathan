import { NextRequest, NextResponse } from 'next/server';
import { detail } from '@/lib/scraper';

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get('source') || '';
  const slug = req.nextUrl.searchParams.get('slug') || '';

  if (!source || !slug) {
    return NextResponse.json(
      { error: 'Parameter source dan slug wajib diisi' },
      { status: 400 }
    );
  }

  try {
    const data = await detail(source, slug);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gagal mengambil detail komik';
    const status = /tidak ditemukan/.test(msg) ? 404 : 502;
    return NextResponse.json({ error: msg }, { status });
  }
}