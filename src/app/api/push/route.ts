import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
import { buildChapterHref } from '@/lib/utils';

const HOSTS = /(^fcm\.googleapis\.com|\.push\.services\.mozilla\.com|\.push\.apple\.com|\.notify\.windows\.com)$/;

// Dipanggil oleh Database Webhook Supabase saat ada baris baru di notifications
export async function POST(req: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Unauthorized', { status: 401 });
  const { record } = await req.json();
  webpush.setVapidDetails(process.env.NEXT_PUBLIC_SITE_URL || 'https://leviathan.vercel.app',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data } = await db.from('push_subscriptions').select('endpoint, sub').eq('user_id', record.user_id);
  const url = record.chapter_slug ? buildChapterHref(record.source, record.chapter_slug) : record.href || '/';
  const payload = JSON.stringify({ title: record.title, body: record.body, url });
  await Promise.all((data ?? []).map(async (row) => {
    if (!HOSTS.test(new URL(row.endpoint).hostname)) return;
    try {
      await webpush.sendNotification(row.sub, payload);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('endpoint', row.endpoint);
    }
  }));
  return Response.json({ ok: true });
}
