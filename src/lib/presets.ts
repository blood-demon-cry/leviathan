import type { AppPrefs } from './prefs';

type Isi = Partial<AppPrefs> & { lightMode?: boolean; preload?: boolean };

// Semua mati dulu; tiap preset cuma menyebut yang dinyalakan.
const DASAR = {
  anim: false, blur: false, autoSlide: false, webFont: false, kentang: false, halus: false,
  ambient: false, kartu3d: false, kilau: false, latarGerak: false, animSpeed: 'normal' as const,
  lightMode: false, preload: false,
};
const ULTRA: Isi = { anim: true, blur: true, autoSlide: true, webFont: true, halus: true, ambient: true, preload: true };

const PRESET: Record<string, Isi> = {
  kentang: { kentang: true, lightMode: true },
  lite: { lightMode: true },
  data: { anim: true, blur: true, lightMode: true },
  baterai: { webFont: true, preload: true },
  minimalis: { anim: true, webFont: true },
  balanced: { anim: true, blur: true, webFont: true, preload: true },
  smooth: { anim: true, halus: true, webFont: true, preload: true },
  sinematik: { anim: true, blur: true, autoSlide: true, webFont: true, ambient: true, animSpeed: 'lambat' },
  ultra: ULTRA,
  ultramax: { ...ULTRA, kartu3d: true, kilau: true, latarGerak: true },
};

export const PILIHAN_PRESET = [
  ['auto', 'Auto'], ['custom', 'Custom'], ['kentang', 'Kentang'], ['lite', 'Lite'], ['data', 'Hemat data'],
  ['baterai', 'Hemat baterai'], ['minimalis', 'Minimalis'], ['balanced', 'Balanced'], ['smooth', 'Smooth'],
  ['sinematik', 'Sinematik'], ['ultra', 'Ultra'], ['ultramax', 'Ultra Max'],
] as const;

function deteksi(): string {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (n.connection?.saveData) return 'data';
  const ram = n.deviceMemory ?? 4; // tidak didukung semua browser
  return ram <= 2 ? 'kentang' : ram <= 3 ? 'lite' : ram <= 6 ? 'balanced' : 'ultra';
}

export function terapkanPreset(id: string) {
  const isi = PRESET[id === 'auto' ? deteksi() : id];
  if (!isi) return null;
  const { lightMode, preload, ...efek } = { ...DASAR, ...isi };
  const app: Partial<AppPrefs> = { ...efek, preset: id };
  return { app, baca: { lightMode, preload } };
}
