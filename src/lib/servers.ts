// Server yang bisa dipilih di halaman Komik (lewat menu garis tiga).
export const SERVERS = [
  { value: 'komikcast', label: 'Server 1' },
  { value: 'josei', label: 'Server 2' },
  { value: 'komikstation', label: 'Server 3' },
  { value: 'komiku', label: 'Server 4' },
  { value: 'komikid', label: 'Server 5' },
  { value: 'mgkomik', label: 'Server 6' },
  { value: 'shinigami', label: 'Server 7' },
  { value: 'hatsu', label: 'Server 8' },
  { value: 'siikomik', label: 'Server 9' },
  { value: 'mangadex', label: 'Server 10' },
] as const;

const KUNCI = 'leviathan_server';

/** Server yang dipakai: dari alamat, kalau tidak ada dari pilihan terakhir, kalau tidak ada Server 1. */
export function serverAktif(dariUrl?: string | null): string {
  const sah = (v?: string | null) => SERVERS.find((s) => s.value === v)?.value;
  let simpan: string | null = null;
  try { simpan = localStorage.getItem(KUNCI); } catch {}
  const pilih = sah(dariUrl) || sah(simpan) || SERVERS[0].value;
  try { localStorage.setItem(KUNCI, pilih); } catch {}
  return pilih;
}
