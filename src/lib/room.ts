// Tipe dan aturan bersama Room Music.
export type Lagu = { videoId: string; title: string; thumbnail: string; duration?: string; channel?: string };
export type Keadaan = { lagu: Lagu; mulai: number; jeda: number | null }; // mulai = jam server saat detik ke-0
export type InfoRoom = { nama: string; publik: boolean; bebas: boolean }; // bebas = semua boleh atur lagu
export type Anggota = {
  id: string; uid: string; nama: string; foto: string | null; frame: string;
  sejak: number; pembuat: boolean; tahta: number; memuat: boolean; ping: number;
};
export type Pesan = { id: string; dari: string; nama: string; teks: string; pada: number };
export type RoomPublik = { kode: string; nama: string; host: string; judul: string; foto: string; orang: number };

export const REAKSI = ['❤️', '🔥', '😂', '😭', '👏', '🎶'];
export const MAKS_ANTREAN = 30;
export const MAKS_PESAN = 80;
export const TAUTAN = /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|discord\.gg\/)/i;

/** Host: yang terakhir diserahi, lalu pembuat room, lalu yang paling lama di room. */
export const hostDari = (a: Anggota[]): Anggota | undefined =>
  [...a].sort((x, y) => y.tahta - x.tahta || Number(y.pembuat) - Number(x.pembuat) || x.sejak - y.sejak)[0];

type Profil = { username?: string | null; display_name?: string | null } | null;
type Meta = { full_name?: string; name?: string; username?: string };

/** Username; kalau belum pasang username, nama. Alamat email tidak pernah dipakai. */
export function namaTampil(p: Profil, meta: Meta = {}, email = ''): string {
  const u = p?.username || meta.username;
  if (u && !/^pembaca(_|$)/.test(u)) return u; // "pembaca_..." = username otomatis dari sistem
  const depanEmail = email.split('@')[0].toLowerCase();
  const nama = [p?.display_name, meta.full_name, meta.name].find((x) => x && x.toLowerCase() !== depanEmail);
  return nama || u || 'Anggota';
}
