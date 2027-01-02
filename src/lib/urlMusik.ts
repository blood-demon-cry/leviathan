// API putar hanya menerima kata kunci, jadi judul lagu ikut dikirim bersama videoId.
export function urlMusik(l: { videoId: string; title: string; channel?: string }) {
  const artis = (l.channel || '').replace(/\s*(- topic|vevo|official)\s*$/i, '').trim();
  // Judul dari radio YT Music sering tanpa nama penyanyi
  const judul = l.title.includes(' - ') || !artis ? l.title : `${l.title} ${artis}`;
  return `/api/musik?id=${l.videoId}&judul=${encodeURIComponent(judul.slice(0, 150))}`;
}
