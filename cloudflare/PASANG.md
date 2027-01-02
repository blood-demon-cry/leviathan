# Pasang cache D1 (bisa dari HP, lewat dash.cloudflare.com)

1. Storage & Databases > D1 > Create database, nama `leviathan-cache`.
2. Buka tab Console database itu, tempel isi `schema.sql`, jalankan.
3. Workers & Pages > Create > Worker (Hello World), nama `leviathan-cache`, Deploy.
4. Edit code: ganti semua isinya dengan `cache-worker.js`, Deploy.
5. Settings > Bindings > Add > D1 database: nama variabel `DB`, pilih `leviathan-cache`.
6. Settings > Variables and Secrets: tambah `SECRET` (tipe Secret, isi teks acak panjang) dan `APP_URL` (alamat app, contoh https://domainmu).
7. Settings > Triggers > Cron Triggers: `*/5 * * * *`.
8. Di Vercel > Settings > Environment Variables:
   - `D1_CACHE_URL` = alamat Worker (https://leviathan-cache.xxxx.workers.dev)
   - `D1_CACHE_SECRET` = sama persis dengan `SECRET`
9. Redeploy.

Tanpa dua variabel itu, app berjalan seperti biasa tanpa cache D1.

## Cron notifikasi chapter baru
1. Di Worker: Settings > Variables and Secrets, tambah `CRON_SECRET` (tipe Secret, teks acak panjang). Pastikan `APP_URL` sudah diisi.
2. Di Vercel: tambah `CRON_SECRET` dengan isi yang sama, lalu redeploy.
3. Pastikan Cron Trigger `*/5 * * * *` aktif, dan kode Worker sudah versi `cache-worker.js` terbaru.

Cek hasilnya di Worker > Logs: `cek-chapter 200` berarti jalan, `401` berarti `CRON_SECRET` tidak sama.

Kalau cuma butuh cron tanpa cache D1, lewati langkah 1, 2, 5, dan 8 di atas.
