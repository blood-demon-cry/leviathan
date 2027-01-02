'use client';
import { useEffect, useRef, useState } from 'react';

export type CropRect = [x: number, y: number, w: number, h: number]; // pecahan 0..1 dari ukuran asli

type Props = {
  file: File; width: number; height: number; round?: boolean;
  keepOriginal?: boolean; // GIF/video: file tidak digambar ulang, hanya posisi potongnya yang dikembalikan
  transparan?: boolean; // stiker: latar tidak diisi, hasil WebP/PNG
  onCancel: () => void; onDone: (blob: Blob, crop?: CropRect) => void;
};

export function ImageCropper({ file, width, height, round, keepOriginal, transparan, onCancel, onDone }: Props) {
  const [src, setSrc] = useState('');
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 }); // geseran dari tengah, piksel layar
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const isVideo = file.type.startsWith('video/');
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const vw = Math.min(320, typeof window === 'undefined' ? 320 : window.innerWidth - 48);
  const vh = (vw * height) / width;
  const scale = nat.w ? Math.max(vw / nat.w, vh / nat.h) * zoom : 1;
  const clamp = (p: { x: number; y: number }, s = scale) => {
    const mx = Math.max(0, (nat.w * s - vw) / 2);
    const my = Math.max(0, (nat.h * s - vh) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };

  const save = () => {
    if (!nat.w) return;
    setBusy(true);
    const left = (vw - nat.w * scale) / 2 + pos.x;
    const top = (vh - nat.h * scale) / 2 + pos.y;
    if (keepOriginal) {
      const n = (v: number) => Math.round(v * 1e5) / 1e5;
      return onDone(file, [n(-left / (nat.w * scale)), n(-top / (nat.h * scale)), n(vw / (nat.w * scale)), n(vh / (nat.h * scale))]);
    }
    if (!img.current) return;
    const c = document.createElement('canvas');
    c.width = width; c.height = height;
    const g = c.getContext('2d')!;
    const k = width / vw;
    if (!transparan) {
      g.fillStyle = '#12121A';
      g.fillRect(0, 0, width, height);
    }
    g.drawImage(img.current, left * k, top * k, nat.w * scale * k, nat.h * scale * k);
    c.toBlob((b) => (b ? onDone(b) : setBusy(false)), transparan ? 'image/webp' : 'image/jpeg', 0.9);
  };

  const media = { width: nat.w * scale || undefined, left: (vw - nat.w * scale) / 2 + pos.x, top: (vh - nat.h * scale) / 2 + pos.y };

  return (
    <div role="dialog" aria-label="Atur potongan" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-black/95 p-6">
      <p className="text-sm text-text">Geser untuk memilih bagian yang dipakai</p>
      <div className="relative touch-none select-none overflow-hidden rounded-lg" style={{ width: vw, height: vh }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const dx = e.clientX - last.current.x, dy = e.clientY - last.current.y;
          last.current = { x: e.clientX, y: e.clientY };
          setPos((p) => clamp({ x: p.x + dx, y: p.y + dy }));
        }}
        onPointerUp={() => (last.current = null)} onPointerCancel={() => (last.current = null)}>
        {src && (isVideo ? (
          <video src={src} autoPlay loop muted playsInline className="pointer-events-none absolute max-w-none"
            onLoadedMetadata={(e) => {
              const { videoWidth: w, videoHeight: h } = e.currentTarget;
              if (w && h) setNat({ w, h }); else setFailed(true);
            }}
            onError={() => setFailed(true)} style={media} />
        ) : (
          <img ref={img} src={src} alt="" draggable={false} className="absolute max-w-none"
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setFailed(true)} style={media} />
        ))}
        {round && <div className="pointer-events-none absolute inset-0 rounded-full border border-white/70 shadow-[0_0_0_999px_rgba(0,0,0,.6)]" />}
      </div>
      {failed && <p role="alert" className="text-center text-xs text-primary-light">File tidak bisa diputar di perangkat ini. Coba format lain.</p>}
      <label className="flex w-full max-w-xs items-center gap-3 text-xs text-muted">
        Zoom
        <input type="range" min={1} max={4} step={0.01} value={zoom} className="flex-1 accent-primary"
          onChange={(e) => {
            const z = Number(e.target.value);
            const s = (scale / zoom) * z;
            setZoom(z);
            setPos((p) => clamp({ x: (p.x * z) / zoom, y: (p.y * z) / zoom }, s));
          }} />
      </label>
      <div className="flex w-full max-w-xs gap-3">
        <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-border py-2.5 text-sm text-text">Batal</button>
        <button type="button" onClick={save} disabled={busy || !nat.w} className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? 'Menyimpan...' : 'Pakai'}
        </button>
      </div>
    </div>
  );
}
