import { createClient } from '@supabase/supabase-js';
import { terbaru } from '@/lib/scraper';
import { chapterNumber, titleKey } from '@/lib/dedupe';
import { buildDetailHref } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Dipanggil cron (Vercel atau Worker Cloudflare) untuk mengabari pembaca soal chapter baru
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });

  const data = (await terbaru(60)).flatMap((c) => {
    const kunci = titleKey(c.judul);
    const angka = chapterNumber(c);
    if (!kunci || angka === null || c.dewasa) return [];
    return [{ kunci, angka, judul: c.judul, label: c.chapterTerbaru || `Chapter ${angka}`, href: buildDetailHref(c.source, c.slug) }];
  });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: jumlah, error } = await db.rpc('umumkan_chapter', { p: data });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ dicek: data.length, notifikasi: jumlah });
}
