export interface AppPrefs {
  theme: 'gelap' | 'hitam' | 'terang' | 'sistem';
  accent: 'ungu' | 'merah' | 'biru' | 'hijau';
  font: string; // 'inter', 'sistem', atau nama Google Font
  webFont: boolean;
  preset: string;
  kentang: boolean;
  halus: boolean;
  ambient: boolean;
  kartu3d: boolean;
  kilau: boolean;
  latarGerak: boolean;
  animSpeed: 'cepat' | 'normal' | 'lambat';
  textSize: number;
  anim: boolean;
  blur: boolean;
  autoSlide: boolean;
}

export const DEFAULT_PREFS: AppPrefs = {
  theme: 'gelap', accent: 'ungu', font: 'inter', webFont: true, preset: 'custom', kentang: false, halus: false, ambient: false, kartu3d: false, kilau: false, latarGerak: false, animSpeed: 'normal', textSize: 100, anim: true, blur: true, autoSlide: true,
};

export const PREFS_KEY = 'leviathan_prefs';

export function getPrefs(): AppPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}

// Harus berdiri sendiri: isinya juga disisipkan sebagai script di <head> biar tidak berkedip.
export function applyPrefs(p: Partial<AppPrefs>) {
  const el = document.documentElement;
  el.dataset.theme = p.theme === 'sistem' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'terang' : 'gelap') : p.theme || 'gelap';
  el.dataset.accent = p.accent || 'ungu';
  el.dataset.font = p.font || 'inter';
  el.dataset.anim = p.anim === false ? 'off' : 'on';
  el.dataset.blur = p.blur === false ? 'off' : 'on';
  const nama = p.webFont !== false && p.font && p.font !== 'inter' && p.font !== 'sistem' ? p.font : '';
  if (nama) {
    const id = 'font-' + nama.replace(/ /g, '-');
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=' + nama.replace(/ /g, '+') + ':wght@400;700&display=swap';
      document.head.appendChild(link);
    }
  }
  el.style.setProperty('--font-pilihan', nama ? '"' + nama + '"' : 'system-ui');
  if (nama) el.dataset.font = 'web';
  el.dataset.kentang = p.kentang ? 'on' : 'off';
  el.dataset.halus = p.halus ? 'on' : 'off';
  el.dataset.ambient = p.ambient ? 'on' : 'off';
  el.dataset.card3d = p.kartu3d ? 'on' : 'off';
  el.dataset.kilau = p.kilau ? 'on' : 'off';
  el.dataset.latar = p.latarGerak ? 'on' : 'off';
  el.dataset.speed = p.animSpeed || 'normal';
  el.style.fontSize = (p.textSize || 100) + '%';
  // warna bar browser ikut tema
  const warna = el.dataset.theme === 'terang' ? '#f6f6f8' : el.dataset.theme === 'hitam' ? '#000000' : '#09090d';
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', warna);
  // tema "Sistem" langsung ikut kalau tema HP diganti
  matchMedia('(prefers-color-scheme: light)').onchange = (e) => {
    if (p.theme !== 'sistem') return;
    el.dataset.theme = e.matches ? 'terang' : 'gelap';
    meta.setAttribute('content', e.matches ? '#f6f6f8' : '#09090d');
  };
}

export function savePrefs(next: AppPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {}
  applyPrefs(next);
}
