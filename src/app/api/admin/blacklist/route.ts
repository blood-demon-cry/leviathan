import { NextRequest, NextResponse } from 'next/server';
import { superAdmin } from '@/lib/superAdmin';
import { adminChapter, adminDaftar, adminDetail } from '@/lib/scraper';

export const dynamic = 'force-dynamic';

// Tidak boleh tersimpan di CDN atau browser.
const kirim = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(req: NextRequest) {
  if (!(await superAdmin(req))) return kirim({ error: 'Khusus super admin' }, 403);

  const q = req.nextUrl.searchParams;
  const source = q.get('source') || 'semua';
  const slug = q.get('slug') || '';
  const chapter = q.get('chapter') || '';
  const page = Math.max(1, Number(q.get('page')) || 1);

  try {
    if (chapter) return kirim(await adminChapter(source, chapter));
    if (slug) return kirim(await adminDetail(source, slug));
    return kirim(await adminDaftar(source, page));
  } catch (e) {
    return kirim({ error: e instanceof Error ? e.message : 'Gagal memuat' }, 502);
  }
}
