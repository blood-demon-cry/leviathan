'use client';

import { useEffect, useState } from 'react';
import { ReaderOptions } from '@/components/settings/ReaderOptions';
import { Geser, Pilihan, Saklar } from '@/components/settings/ui';
import { PILIHAN_PRESET, terapkanPreset } from '@/lib/presets';
import { DEFAULT_PREFS, getPrefs, savePrefs, type AppPrefs } from '@/lib/prefs';
import { DEFAULT_READER_SETTINGS, getReaderSettings, saveReaderSettings, type ReaderSettings } from '@/lib/storage';

const FONT = [['inter', 'Inter'], ['sistem', 'Sistem'], ...['Plus Jakarta Sans', 'Poppins', 'Nunito', 'Outfit', 'Manrope', 'DM Sans', 'Lexend', 'Rubik', 'Sora', 'Quicksand', 'Comic Neue'].map((f) => [f, f] as const)] as readonly (readonly [string, string])[];
const TAB = [['performa', 'Performa'], ['tampilan', 'Tampilan'], ['baca', 'Baca']] as const;

export default function PengaturanPage() {
  const [tab, setTab] = useState<(typeof TAB)[number][0]>('performa');
  const [p, setP] = useState<AppPrefs>(DEFAULT_PREFS);
  const [r, setR] = useState<ReaderSettings>(DEFAULT_READER_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setP(getPrefs());
    setR(getReaderSettings());
    setReady(true);
  }, []);

  if (!ready) return null;

  const app = (patch: Partial<AppPrefs>) => {
    const next = { ...p, ...patch };
    setP(next);
    savePrefs(next);
  };
  const baca = (patch: Partial<ReaderSettings>) => {
    const next = { ...r, ...patch };
    setR(next);
    saveReaderSettings(next);
  };

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <h1 className="text-xl font-bold text-text">Pengaturan</h1>
      <div className="flex gap-1 rounded-2xl border border-border bg-surface p-1">
        {TAB.map(([v, label]) => (
          <button key={v} type="button" onClick={() => setTab(v)}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold ${tab === v ? 'bg-bg text-primary-light' : 'text-muted'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'performa' && (
        <div className="space-y-5">
          <Pilihan label="Mode" value={p.preset} options={PILIHAN_PRESET} onChange={(id) => {
            const hasil = terapkanPreset(id);
            if (!hasil) return app({ preset: 'custom' });
            app(hasil.app);
            baca(hasil.baca);
          }} />
          <Saklar label="Animasi" desc="Kalau mati, kilau dan latar bergerak ikut berhenti" on={p.anim} onChange={(anim) => app({ anim, preset: 'custom' })} />
          <Saklar label="Blur / kaca" on={p.blur} onChange={(blur) => app({ blur, preset: 'custom' })} />
          <Saklar label="Scroll halus" desc="Saat lompat ke atas atau bawah" on={p.halus} onChange={(halus) => app({ halus, preset: 'custom' })} />
          <Saklar label="Cahaya cover" on={p.ambient} onChange={(ambient) => app({ ambient, preset: 'custom', ...(ambient && { kentang: false }) })} />
          <Saklar label="Kartu 3D" on={p.kartu3d} onChange={(kartu3d) => app({ kartu3d, preset: 'custom' })} />
          <Saklar label="Kilau kartu" on={p.kilau} onChange={(kilau) => app({ kilau, preset: 'custom', ...(kilau && { anim: true }) })} />
          <Saklar label="Latar bergerak" on={p.latarGerak} onChange={(latarGerak) => app({ latarGerak, preset: 'custom', ...(latarGerak && { anim: true }) })} />
          <Saklar label="Mode kentang (tanpa bayangan)" on={p.kentang} onChange={(kentang) => app({ kentang, preset: 'custom', ...(kentang && { ambient: false }) })} />
          <Pilihan label="Kecepatan animasi" value={p.animSpeed} onChange={(animSpeed) => app({ animSpeed, preset: 'custom', anim: true })}
            options={[['cepat', 'Cepat'], ['normal', 'Normal'], ['lambat', 'Lambat']]} />
          <Saklar label="Slider otomatis" on={p.autoSlide} onChange={(autoSlide) => app({ autoSlide, preset: 'custom' })} />
          <Saklar label="Font web" on={p.webFont} onChange={(webFont) => app({ webFont, preset: 'custom' })} />
          <Saklar label="Muat halaman ringan" on={r.lightMode} onChange={(lightMode) => { app({ preset: 'custom' }); baca({ lightMode }); }} />
          <Saklar label="Preload chapter" on={r.preload} onChange={(preload) => { app({ preset: 'custom' }); baca({ preload }); }} />
        </div>
      )}

      {tab === 'tampilan' && (
        <div className="space-y-5">
          <Pilihan label="Tema" value={p.theme} onChange={(theme) => app({ theme })}
            options={[['gelap', 'Gelap'], ['hitam', 'Hitam'], ['terang', 'Terang'], ['sistem', 'Sistem']]} />
          <Pilihan label="Warna" value={p.accent} onChange={(accent) => app({ accent })}
            options={[['ungu', 'Ungu'], ['merah', 'Merah'], ['biru', 'Biru'], ['hijau', 'Hijau']]} />
          <Pilihan label="Font" value={p.font} onChange={(font) => app({ font, ...(font !== 'inter' && font !== 'sistem' && { webFont: true, preset: 'custom' }) })}
            options={FONT} />
          <Geser label="Ukuran teks" value={p.textSize} min={85} max={120} onChange={(textSize) => app({ textSize })} />
        </div>
      )}

      {tab === 'baca' && <ReaderOptions s={r} onUpdate={baca} />}

      <button type="button" className="w-full rounded-xl border border-rose-500/40 py-3 text-sm font-semibold text-rose-400"
        onClick={() => { app(DEFAULT_PREFS); baca(DEFAULT_READER_SETTINGS); }}>
        Reset semua pengaturan
      </button>
    </div>
  );
}
