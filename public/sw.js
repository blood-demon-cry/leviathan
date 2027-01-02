self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(d.title || 'Leviathan', { body: d.body, icon: '/icons/logo.png', data: d.url || '/' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data));
});

// ---- Baca offline ----
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));

const dariSimpanan = async (req) => (await caches.match(req)) || fetch(req);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  if (url.pathname === '/api/image' || url.pathname.startsWith('/_next/static/') || url.pathname === '/icons/logo.png') {
    e.respondWith(dariSimpanan(req));
    return;
  }
  if (req.mode !== 'navigate') return;

  // Halaman: ambil dari internet dulu, baru dari simpanan kalau offline
  e.respondWith(fetch(req).catch(async () => {
    if (url.pathname.startsWith('/chapter/')) return Response.redirect('/unduhan/baca?c=' + encodeURIComponent(url.pathname));
    if (url.pathname.startsWith('/unduhan')) return (await caches.match(url.pathname)) || Response.error();
    return Response.redirect('/unduhan');
  }));
});
