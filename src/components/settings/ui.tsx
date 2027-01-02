export function Judul({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{children}</p>;
}

export function Pilihan<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void;
}) {
  return (
    <div>
      <Judul>{label}</Judul>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, teks]) => (
          <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
            className={`flex-1 whitespace-nowrap rounded-xl border px-3 py-2.5 text-xs font-semibold ${
              value === v ? 'border-primary bg-primary text-white' : 'border-border bg-bg text-muted'
            }`}>
            {teks}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Saklar({ label, desc, on, onChange }: {
  label: string; desc?: string; on: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-text">{label}</p>
        {desc && <p className="text-xs text-muted">{desc}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
        className={`h-6 w-11 shrink-0 rounded-full ${on ? 'bg-primary' : 'bg-border'}`}>
        <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

export function Geser({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <Judul>{label} · {value}%</Judul>
      <input type="range" min={min} max={max} step={5} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" />
    </label>
  );
}

export function Stepper({ value, min, max, step, unit, onChange }: {
  value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void;
}) {
  const btn = 'px-4 py-2 text-base text-text';
  return (
    <div className="inline-flex items-center rounded-xl border border-border bg-bg">
      <button type="button" aria-label="Kurangi" className={btn} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <span className="min-w-16 text-center text-xs font-semibold text-muted">{value} {unit}</span>
      <button type="button" aria-label="Tambah" className={btn} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  );
}
