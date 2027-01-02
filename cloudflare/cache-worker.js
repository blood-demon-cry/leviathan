// Worker penyimpan cache Leviathan di D1.
// Binding: DB (database D1). Variabel: SECRET (rahasia, sama dengan D1_CACHE_SECRET di app), APP_URL (alamat app),
// CRON_SECRET (opsional, sama dengan di Vercel: untuk notifikasi chapter baru).
/** Berapa detail disiapkan per putaran cron. Paket gratis membatasi 50 request per putaran. */
const PER_PUTARAN = 12;

/** Sinopsis dan daftar chapter komik di beranda, digilir tiap putaran supaya semua kebagian. */
async function siapkanDetail(app) {
  try {
    const r = await fetch(`${app}/api/home?limit=16`);
    if (!r.ok) return;
    const d = await r.json();
    const semua = [d.update, d.projectUpdate, d.populer?.manga, d.populer?.manhwa, d.populer?.manhua].flatMap((x) => x || []);
    const unik = [...new Map(semua.map((x) => [`${x.source}/${x.slug}`, x])).values()];
    if (!unik.length) return;
    const awal = (Math.floor(Date.now() / 300000) * PER_PUTARAN) % unik.length;
    const giliran = [...unik.slice(awal), ...unik.slice(0, awal)].slice(0, PER_PUTARAN);
    await Promise.allSettled(
      giliran.map((x) => fetch(`${app}/api/detail?source=${encodeURIComponent(x.source)}&slug=${encodeURIComponent(x.slug)}`))
    );
  } catch {
    // dicoba lagi di putaran berikutnya
  }
}

export default {
  async fetch(req, env) {
    if (!env.SECRET || req.headers.get('x-cache-key') !== env.SECRET) return new Response('ditolak', { status: 401 });
    const k = new URL(req.url).searchParams.get('k');
    if (!k) return new Response('k kosong', { status: 400 });

    if (req.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, updated_at FROM cache WHERE key = ?').bind(k).first();
      if (!row) return new Response('belum ada', { status: 404 });
      return Response.json({ data: JSON.parse(row.data), at: row.updated_at });
    }
    if (req.method === 'PUT') {
      await env.DB.prepare(
        'INSERT INTO cache (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at'
      ).bind(k, await req.text(), Date.now()).run();
      return new Response('ok');
    }
    if (req.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM cache WHERE key = ?').bind(k).run();
      return new Response('ok');
    }
    return new Response('metode tidak didukung', { status: 405 });
  },

  // Cron: panggil halaman yang paling sering dibuka supaya datanya selalu siap.
  async scheduled(_event, env) {
    const app = String(env.APP_URL || '').replace(/\/+$/, '');
    if (app) {
      // Notifikasi chapter baru: didahulukan supaya tidak kehabisan jatah request
      if (env.CRON_SECRET) {
        try {
          const r = await fetch(`${app}/api/cek-chapter`, { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
          console.log('cek-chapter', r.status, await r.text());
        } catch (e) {
          console.log('cek-chapter gagal', String(e));
        }
      }
      await Promise.allSettled(
        ['/api/pustaka?source=komikcast&tipe=&page=1&limit=30', '/api/project?page=1'].map((p) => fetch(app + p))
      );
      await siapkanDetail(app);
    }
    if (env.DB) await env.DB.prepare('DELETE FROM cache WHERE updated_at < ?').bind(Date.now() - 7 * 86400000).run();
  },
};
