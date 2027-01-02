import { RANKS } from '@/lib/qi';

export default function PanduanPage() {
  return (
    <div className="space-y-4 text-sm text-muted">
      <h1 className="text-xl font-bold text-text">Panduan, Qi & Tingkatan</h1>
      <p>Baca satu chapter minimal 30 detik dapat Qi sesuai peringkatmu. Tiap chapter dihitung sekali, maksimal 100 chapter per hari. Harus masuk akun.</p>
      <ul className="space-y-1">
        {RANKS.map((r) => <li key={r.name}><b className="text-text">{r.name}</b>: {r.qi}, mulai {r.min.toLocaleString('id-ID')} Qi, +{r.gain} per chapter</li>)}
      </ul>
      <p>Bookmark, riwayat, dan antrean tersimpan di perangkat. Pindah HP pakai Backup akun di halaman Profil (verifikasi email).</p>
    </div>
  );
}
