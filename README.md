# Leviathan

Web baca manga, manhwa, dan manhua bertema dark purple, dibuat dengan Next.js, Supabase, dan Firebase.

## Fitur
- Daftar komik, pencarian, genre, detail, dan reader (gulir/halaman, autoscroll, infinity chapter)
- Pustaka: bookmark, riwayat, antrean, backup akun via verifikasi email (`supabase/user_library.sql`)
- Akun email dan Google; foto, banner, bingkai, nama, username
- Komentar (balasan, mention, spoiler, gambar/GIF), reaksi, lapor chapter
- Postingan review, chat global realtime
- Notifikasi: Komik, Komunitas, Akun, tandai dibaca, push
- Sistem Qi, peringkat, dan leaderboard

## Teknologi
Next.js 15, React 19, TypeScript, Tailwind CSS 3, Supabase (Auth, Postgres, Storage, Realtime), Firebase (popup Google), web-push.

## Instalasi
1. Siapkan Node.js 20 atau lebih baru.
2. `npm install`
3. Salin `.env.example` menjadi `.env.local`, lalu isi.
4. Jalankan seluruh `supabase/schema.sql` di SQL Editor Supabase (aman diulang), lalu `supabase/komunitas.sql` (wajib setelahnya, termasuk setiap kali `schema.sql` dijalankan ulang).
5. `npm run dev`, buka http://localhost:3000

## Environment
| Variabel | Kegunaan | Wajib |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY | Database dan akun | Untuk fitur akun |
| NEXT_PUBLIC_FIREBASE_API_KEY, _AUTH_DOMAIN, _PROJECT_ID, _APP_ID | Login Google | Opsional |
| CF_PROXY_URL, CF_PROXY_SECRET | Proxy scraper | Opsional |
| NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY | Push | Untuk push |
| SUPABASE_SERVICE_ROLE_KEY, PUSH_WEBHOOK_SECRET | Endpoint push (rahasia) | Untuk push |
| NEXT_PUBLIC_SITE_URL | Alamat situs | Disarankan |

Jangan pernah commit `.env.local`. Service role key tidak boleh diberi awalan `NEXT_PUBLIC_`.

## Setup layanan
**Login Google:** aktifkan provider Google di Firebase dan tambahkan domain situs di Authorized domains. Di Supabase (Authentication > Providers > Google), aktifkan dan isi Client ID dengan Web client ID dari Firebase. Jika muncul error nonce, aktifkan "Skip nonce check".

**Push:** buat kunci dengan `npx web-push generate-vapid-keys`. Buat Database Webhook Supabase pada tabel `notifications`, event Insert, POST ke `https://domainmu/api/push`, dengan header `x-webhook-secret` bernilai sama dengan `PUSH_WEBHOOK_SECRET`.

## Deploy (Vercel)
Impor repository, isi semua environment variable, lalu deploy. Region diatur `sin1` di `vercel.json`.

## Sistem Qi
Membaca satu chapter minimal 30 detik (harus login) memberi Qi. Satu chapter dihitung sekali, maksimal 100 chapter per 24 jam.

| Peringkat | Qi | Mulai | Per chapter |
|---|---|---|---|
| Mortal | No Qi | 0 | 10 |
| Third-Rate | Internal Qi | 100 | 12 |
| Second-Rate | Internal Energy | 300 | 15 |
| First-Rate | Shaping Qi | 900 | 20 |
| Master | Infused Qi | 2400 | 30 |
| Super Master | Weapon Qi | 6000 | 40 |
| Superior Master | Qi Telekinesis | 14000 | 55 |
| Supreme Master | Air Sword Qi | 30500 | 75 |
| Divine Master | Invisible Sword Qi | 60500 | 100 |
| Heavenly Master | Heart Sword Qi | 110500 | 130 |
| Void Master | Space Sword Qi | 201500 | 170 |
| Willful Master | Will Qi | 354500 | 220 |

Ubah angka di `src/lib/qi.ts` dan fungsi `read_chapter` di `supabase/schema.sql` secara bersamaan.

## Struktur
```
src/app          halaman dan API route
src/components   komponen UI
src/lib          scraper, auth, penyimpanan, Qi
supabase         schema.sql
public           ikon dan service worker
```

## Notifikasi chapter baru
Bookmark pengguna yang login dikirim ke server, lalu `/api/cek-chapter` membandingkannya dengan daftar terbaru. Cron dijalankan Worker Cloudflare tiap 5 menit; isi `CRON_SECRET` yang sama di Vercel dan di Worker (`cloudflare/PASANG.md`). Push butuh setup Push di atas.

## Keterbatasan
- Notifikasi chapter baru hanya memeriksa 60 komik terbaru tiap putaran, jadi rilis bisa terlewat kalau cron jarang jalan.
- Moderasi chat belum menyaring kata kasar; bergantung pada laporan dan admin.
- Anti-curang Qi belum memastikan chapter benar-benar ada atau dibaca, jadi skrip yang sabar masih bisa mengumpulkan Qi (maksimal 100 chapter per 24 jam).
