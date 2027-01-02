// GANTI dengan email kontak kamu sebelum deploy
const EMAIL = 'email-kamu@contoh.com';

export default function PrivasiPage() {
  const items = [
    ['Data yang dikumpulkan', 'Nama, email, dan foto profil (termasuk dari login Google); username, banner; komentar, postingan, chat, reaksi, laporan; chapter yang dibaca untuk menghitung Qi; data langganan notifikasi push.'],
    ['Penggunaan', 'Data dipakai hanya untuk menjalankan akun, komunitas, peringkat, dan notifikasi Leviathan. Data tidak dijual dan tidak dipakai untuk iklan.'],
    ['Yang terlihat publik', 'Nama, username, foto, banner, komentar, postingan, chat, dan Qi dapat dilihat pengguna lain.'],
    ['Penyimpanan', 'Data diproses oleh Supabase, Firebase (Google), dan Vercel. Bookmark, riwayat, dan antrean disimpan di perangkat kamu; salinannya (termasuk penanda chapter dan pengaturan reader) disimpan di Supabase hanya kalau kamu memakai Backup akun.'],
    ['Hapus data', 'Kirim email dari alamat akunmu untuk meminta penghapusan akun dan datanya.'],
  ];
  return (
    <div className="space-y-4 text-sm text-muted">
      <h1 className="text-xl font-bold text-text">Kebijakan Privasi Leviathan</h1>
      {items.map(([title, body]) => (
        <section key={title}>
          <h2 className="font-semibold text-text">{title}</h2>
          <p>{body}</p>
        </section>
      ))}
      <p>Kontak: {EMAIL}</p>
    </div>
  );
}
