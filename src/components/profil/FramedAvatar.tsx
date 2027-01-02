import { FRAMES } from '@/lib/qi';
import { ProfileBanner } from './ProfileBanner';

// Kanvas 120x120, foto mengisi radius 40. ART = cincin dasar, FX = efek di atasnya.
const ring = (r: number, stroke: string, w: number, dash?: string) => (
  <circle cx="60" cy="60" r={r} fill="none" stroke={stroke} strokeWidth={w} strokeDasharray={dash} />
);
const around = (n: number, el: React.ReactNode, offset = 0) =>
  Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${offset + (i * 360) / n} 60 60)`}>{el}</g>);
const delay = (s: number) => ({ animationDelay: `${s}s` });
// posisi di <g> luar, animasi di <g> dalam (transform CSS menimpa atribut transform)
const particles = (pts: number[][], cls: string, el: React.ReactNode, gap = 0.4) =>
  pts.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><g className={cls} style={delay(i * gap)}>{el}</g></g>);
const spin = (cls: string, el: React.ReactNode) => <g className={cls}>{el}</g>;
const ripple = (color: string, r = 47) => [0, 0.8].map((d) => <g key={d} className="fx-ripple" style={delay(d)}>{ring(r, color, 2)}</g>);

const sparks = (n: number, el: React.ReactNode, offset = 0) =>
  Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${offset + (i * 360) / n} 60 60)`}><g className="fx-twinkle" style={delay((i % 4) * 0.35)}>{el}</g></g>);
const SIDES = [[16, 30], [104, 30], [7, 66], [113, 66], [28, 106], [92, 106]];
const flame = <path d="M0 7C-6 4-5-2-1-6 0-10 3-11 4-15 3-8 8-5 6 1 5 5 3 7 0 7z" fill="#7E22CE" stroke="#E879F9" strokeWidth="1" />;
const plum = <g>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="0" cy="-3.600" r="3.200" fill="#F9A8D4" stroke="#DB2777" strokeWidth=".6" transform={`rotate(${a})`} />)}<circle r="1.800" fill="#FDE047" /></g>;
const petal = <path d="M0-4C4-3 4 2 0 4-4 2-4-3 0-4z" fill="#FBCFE8" />;
const bubble = <circle r="3" fill="#A3E635" fillOpacity=".8" stroke="#3F6212" />;
const dagger = <path d="M60-3l3 9-1.500 7h-3L57 6zM55 13h10v2H55zM58.500 15h3v6h-3z" fill="#D9F99D" stroke="#365314" strokeWidth=".7" />;
const bolt = <path d="M2-12L-6 2h5l-3 11L7-3H1l5-9z" fill="#E0F2FE" stroke="#0284C7" strokeWidth=".8" />;
const drop = <path d="M0-6C2-2 4 0 4 2.500a4 4 0 01-8 0C-4 0-2-2 0-6z" fill="#DC2626" stroke="#FCA5A5" strokeWidth=".6" />;
const star = <path d="M0-6L1.400-1.400 6 0 1.400 1.400 0 6-1.400 1.400-6 0-1.400-1.400z" fill="#FFFBEB" />;

const ART: Record<string, React.ReactNode> = {
  demonic: <>{ring(44, '#3B0764', 7)}{ring(47.500, '#C026D3', 1.500)}{ring(43, '#E879F9', 1, '3 5')}
    <path d="M42 19Q24 14 22-4 31 9 49 14zM78 19q18-5 20-23Q89 9 71 14z" fill="#1E0533" stroke="#D946EF" strokeWidth="1.500" /></>,
  alliance: <>{ring(45, '#1E3A8A', 7)}{ring(48.500, '#FBBF24', 2)}{ring(41.500, '#FBBF24', 1.200)}
    {around(8, <path d="M60 5l5 8-5 6-5-6z" fill="#FBBF24" stroke="#92400E" strokeWidth=".8" />)}</>,
  huashan: <>{ring(44, '#5B2C1B', 4)}
    {ring(48, '#7C3F25', 2)}{around(8, <g transform="translate(60 13)">{plum}</g>)}</>,
  wudang: <>{ring(45, '#E5E7EB', 7)}{ring(45, '#111827', 2.500)}{ring(49.500, '#5EEAD4', 1)}</>,
  shaolin: <>{ring(43, '#B45309', 3)}{around(18, <circle cx="60" cy="13" r="5.400" fill="#92400E" stroke="#FCD34D" strokeWidth="1" />)}</>,
  tang: <>{ring(44, '#14532D', 6)}{ring(44, '#84CC16', 1.500, '12 5 2 5')}{ring(48, '#4D7C0F', 1)}</>,
  namgung: <>{ring(44, '#1E40AF', 6)}{ring(47.500, '#E0F2FE', 1.200)}
    {around(4, <path d="M60-2l5 14-5 8-5-8z" fill="#BAE6FD" stroke="#1D4ED8" strokeWidth="1" />, 45)}</>,
  blood: <>{ring(44, '#7F1D1D', 7)}{around(12, <path d="M57 14l3-12 3 12z" fill="#B91C1C" />)}{ring(44, '#FCA5A5', 1, '2 8')}</>,
  heavenly: <>{ring(49, '#0B0007', 18)}{ring(58.500, '#FBBF24', 2)}{ring(55.500, '#DC2626', 2)}{ring(41.500, '#FBBF24', 2)}</>,
};

const FX: Record<string, React.ReactNode> = {
  // Sekte Iblis Langit: api iblis dan pusaran hitam
  demonic: <>{spin('fx-spin-rev', <>{ring(53, '#D946EF', 1.500)}{around(3, <circle cx="60" cy="7" r="4" fill="#0B0014" stroke="#F0ABFC" strokeWidth="1.500" />)}</>)}
    {particles([[16, 96], [34, 111], [60, 114], [86, 111], [104, 96], [9, 68], [111, 68]], 'fx-rise', flame, 0.27)}</>,
  // Aliansi Murim: formasi panji dan gelombang cahaya
  alliance: <>{ripple('#FDE68A')}{spin('fx-spin-slow', around(4, <path d="M57-4h11l-3 4 3 4h-8v8h-3z" fill="#2563EB" stroke="#FDE68A" strokeWidth="1" />))}
    {particles(SIDES, 'fx-twinkle', star)}</>,
  // Gunung Hua: kelopak plum gugur dan tebasan pedang merah muda
  huashan: <>{ripple('#FBCFE8')}
    {particles([[22, 16], [96, 12], [6, 50], [112, 46], [20, 84], [100, 82], [60, 0]], 'fx-leaf', petal, 0.45)}</>,
  // Wudang: pusaran taiji yin-yang
  wudang: <>{spin('fx-spin-slow', <>{[[60, 8], [60, 112]].map(([x, y]) => <g key={y}><circle cx={x} cy={y} r="8" fill="#F9FAFB" stroke="#111827" />
      <path d={`M${x} ${y - 8}a8 8 0 010 16a4 4 0 010-8a4 4 0 000-8z`} fill="#111827" /><circle cx={x} cy={y - 4} r="1.500" fill="#111827" /><circle cx={x} cy={y + 4} r="1.500" fill="#F9FAFB" /></g>)}</>)}
    {ring(54, '#5EEAD4', 1.500)}{ripple('#99F6E4')}</>,
  // Shaolin: lingkaran cahaya Buddha dan teratai emas
  shaolin: <>{spin('fx-spin-slow', around(16, <path d="M60-6L62 4h-4z" fill="#FDE68A" />))}{ripple('#FBBF24')}
    <path d="M60 118q-7-8 0-18 7 10 0 18zM59 118q-18 0-20-13 14-1 20 13zM61 118q18 0 20-13-14-1-20 13z" fill="#FBBF24" stroke="#B45309" /></>,
  // Klan Tang: senjata rahasia mengorbit dan gelembung racun
  tang: <>{spin('fx-swords', around(6, dagger))}
    {particles([[22, 100], [40, 112], [78, 112], [98, 100], [10, 74], [110, 74]], 'fx-rise', bubble, 0.3)}</>,
  // Klan Namgung: pedang petir
  namgung: <>{particles([[12, 30], [108, 34], [10, 88], [108, 90]], 'fx-flash', bolt, 0.37)}
    {ring(52, '#38BDF8', 1.500)}{ripple('#E0F2FE')}</>,
  // Sekte Darah: denyut, gelombang, dan tetesan darah
  blood: <>{ripple('#EF4444')}{spin('fx-spin-slow', around(8, <path d="M57 8l3-9 3 9z" fill="#EF4444" />))}
    {particles([[26, 100], [44, 109], [60, 112], [76, 109], [94, 100]], 'fx-drop', drop, 0.33)}</>,
  // Heavenly Demon (khusus admin): mahkota api hitam-merah, rune, mata iblis, petir
  heavenly: <>
    {spin('fx-spin-slow', around(16, <path d="M60 3c8 7 8 13 4 17 0-4-2-6-4-7 1 5-2 8-6 9-4-6 1-12 6-19z" fill="#991B1B" stroke="#FBBF24" strokeWidth=".8" />))}
    {spin('fx-spin-rev', <>{ring(52.500, '#FDE68A', 2, '2 5 9 5')}{ring(44.500, '#F87171', 1.500, '14 6 3 6')}</>)}
    {spin('fx-swords', around(3, <g><circle cx="60" cy="10" r="7" fill="#0B0007" stroke="#FBBF24" strokeWidth="1.500" /><ellipse cx="60" cy="10" rx="1.600" ry="5" fill="#EF4444" /></g>))}
    {around(6, <g className="fx-flash"><path d="M61 3l-5 9h4l-3 8 8-11h-4l3-6z" fill="#FEF9C3" stroke="#DC2626" strokeWidth=".7" /></g>, 30)}
    <path d="M40 8Q18 4 17-16 28-1 49 3zM80 8q22-4 23-24Q92-1 71 3z" fill="#140008" stroke="#FBBF24" strokeWidth="1.500" />
    {sparks(12, <path d="M60 0l1.200 3 3 1-3 1-1.200 3-1.200-3-3-1 3-1z" fill="#FDE68A" />, 15)}
    {ripple('#FBBF24', 48)}{ripple('#DC2626', 52)}
  </>,
};

export function FramedAvatar({ url, name, frame, className = 'h-16 w-16', still = false }:
  { url: string | null; name: string; frame: string; className?: string; still?: boolean }) {
  return (
    <span className={`relative inline-block shrink-0 ${still ? 'fx-still' : ''} ${className}`} title={FRAMES[frame]}>
      {/* glow pakai box-shadow + opacity: jauh lebih ringan daripada filter drop-shadow yang dianimasikan */}
      {ART[frame] && <span aria-hidden className={`fx-halo fx-glow-${frame} pointer-events-none absolute inset-[9%]`} />}
      {/* pedang dan cincin digambar di bawah foto, jadi tengahnya tetap bersih */}
      <svg viewBox="0 0 120 120" aria-hidden className={`absolute inset-0 h-full w-full overflow-visible`}><g className={`fx-art-${frame}`}>{ART[frame]}</g></svg>
      {url ? (
        <span className="absolute left-[16.7%] top-[16.7%] block h-[66.6%] w-[66.6%] overflow-hidden rounded-full">
          <ProfileBanner url={url} />
        </span>
      ) : (
        <span className="absolute left-[16.7%] top-[16.7%] flex h-[66.6%] w-[66.6%] items-center justify-center rounded-full bg-surface-elevated text-sm font-bold text-primary-light">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <svg viewBox="0 0 120 120" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">{FX[frame]}</svg>
    </span>
  );
}
