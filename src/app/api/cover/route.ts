import { NextRequest, NextResponse } from 'next/server';
import { search } from '@/lib/scraper';
import { titleKey } from '@/lib/dedupe';

/** Cover dari AniList. Hanya diambil kalau judulnya benar-benar sama, supaya tidak salah gambar. */
async function coverAnilist(judul: string, key: string): Promise<string[]> {
  try {
    const r = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: 'query($s:String){Page(perPage:5){media(search:$s,type:MANGA){title{romaji english native}synonyms coverImage{large}}}}',
        variables: { s: judul },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    const cocok = (j.data?.Page?.media || []).find((m: any) =>
      [m.title?.romaji, m.title?.english, m.title?.native, ...(m.synonyms || [])].some((t) => t && titleKey(t) === key),
    );
    return cocok?.coverImage?.large ? [cocok.coverImage.large] : [];
  } catch {
    return [];
  }
}

/** Cover cadangan: AniList dulu, kalau tidak ada baru judul yang sama dari sumber lain. */
export async function GET(req: NextRequest) {
  const judul = (req.nextUrl.searchParams.get('judul') || '').trim();
  const key = titleKey(judul);
  if (!key) return NextResponse.json({ covers: [] }, { status: 400 });

  try {
    let covers = await coverAnilist(judul, key);
    if (!covers.length) {
      const { hasil } = await search(judul, { gabung: false, limit: 100 });
      covers = [...new Set(hasil.filter((x) => titleKey(x.judul) === key && x.cover).map((x) => x.cover))];
    }
    return NextResponse.json(
      { covers },
      { headers: { 'Cache-Control': covers.length ? 's-maxage=86400' : 's-maxage=300' } }
    );
  } catch {
    return NextResponse.json({ covers: [] }, { status: 502 });
  }
}
