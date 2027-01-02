import { NextRequest, NextResponse } from 'next/server';
import { SERVERS } from '@/lib/servers';

/** Alamat yang tampil memakai s1..s10 (sama dengan urutan "Server N"), bukan nama sumber. */
const ALIAS = new Map<string, string>(SERVERS.map((s, i) => [s.value, `s${i + 1}`]));
const ASLI = new Map<string, string>([...ALIAS].map(([asli, alias]) => [alias, asli]));

export function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const bagian = url.pathname.split('/'); // ['', 'chapter', 'komikstation', ...]

  const asli = ASLI.get(bagian[2]);
  if (asli) {
    bagian[2] = asli;
    url.pathname = bagian.join('/');
    return NextResponse.rewrite(url);
  }

  const alias = ALIAS.get(bagian[2]);
  if (alias) {
    bagian[2] = alias;
    url.pathname = bagian.join('/');
    return NextResponse.redirect(url, 308);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/komik/:source/:path*', '/chapter/:source/:path*'] };
