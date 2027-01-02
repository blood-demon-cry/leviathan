// Media banner dan foto profil: foto, GIF, atau video (diulang tanpa suara).
// Potongan GIF/video disimpan di akhir URL (#c=x,y,w,h, pecahan 0..1) dan diterapkan lewat CSS.
export function isVideoUrl(url: string) {
  return /\.(mp4|webm)$/i.test(url.split(/[?#]/)[0]);
}

function cropStyle(url: string): React.CSSProperties | null {
  const n = url.split('#c=')[1]?.split(',').map(Number);
  if (!n || n.length !== 4 || !n.every(Number.isFinite)) return null;
  const [x, y, w, h] = n;
  if (w <= 0 || w > 1 || h <= 0 || h > 1) return null;
  return { position: 'absolute', maxWidth: 'none', width: `${100 / w}%`, height: `${100 / h}%`, left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%` };
}

export function ProfileBanner({ url }: { url: string }) {
  const crop = cropStyle(url);
  const props = { src: url, className: crop ? undefined : 'h-full w-full object-cover', style: crop ?? undefined };
  return (
    <div className="relative h-full w-full overflow-hidden">
      {isVideoUrl(url)
        ? <video key={url} {...props} autoPlay loop muted playsInline aria-hidden="true" />
        : <img {...props} alt="" referrerPolicy="no-referrer" />}
    </div>
  );
}
