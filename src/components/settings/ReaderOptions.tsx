'use client';

import { DEFAULT_READER_SETTINGS, type ReaderSettings } from '@/lib/storage';
import { Geser, Pilihan, Saklar, Stepper } from './ui';

// Dipakai di halaman Pengaturan dan di laci reader, jadi cuma ditulis sekali.
export function ReaderOptions({ s, onUpdate, onModeChange, modeLocked = false }: {
  s: ReaderSettings;
  onUpdate: (patch: Partial<ReaderSettings>) => void;
  onModeChange?: (mode: ReaderSettings['mode']) => void;
  modeLocked?: boolean;
}) {
  const mode = onModeChange ?? ((m: ReaderSettings['mode']) => onUpdate({ mode: m }));
  // Di halaman Pengaturan semua tetap tampil: Manhwa/Manhua selalu Gulir walau pilihan umumnya Per halaman.
  const gulir = s.mode === 'gulir' || !onModeChange;
  return (
    <div className="space-y-5">
      <Pilihan label="Mode baca" value={s.mode} onChange={mode}
        options={modeLocked ? [['gulir', 'Gulir']] : [['gulir', 'Gulir'], ['halaman', 'Per halaman']]} />
      {modeLocked && <p className="text-xs text-muted">Manhwa/Manhua cuma bisa mode Gulir.</p>}
      {s.mode === 'halaman' && (
        <Pilihan label="Arah baca" value={s.arah} onChange={(arah) => onUpdate({ arah })}
          options={[['ltr', 'Kiri → Kanan'], ['rtl', 'Kanan → Kiri (manga)']]} />
      )}
      <Pilihan label="Latar" value={s.latar} onChange={(latar) => onUpdate({ latar })}
        options={[['tema', 'Tema'], ['hitam', 'Hitam'], ['abu', 'Abu'], ['putih', 'Putih']]} />
      <p className="!mt-2 text-xs text-muted">Di samping gambar, latar terlihat kalau lebarnya di bawah 100%.</p>
      {s.mode === 'gulir' && <Saklar label="Ada celah antar gambar" on={s.celah} onChange={(celah) => onUpdate({ celah })} />}
      <Geser label="Lebar gambar di PC" value={s.lebarPc} min={50} max={100} onChange={(lebarPc) => onUpdate({ lebarPc })} />
      <Geser label="Lebar gambar di HP" value={s.lebar} min={50} max={100} onChange={(lebar) => onUpdate({ lebar })} />
      <Geser label="Kecerahan" value={s.cerah} min={40} max={130} onChange={(cerah) => onUpdate({ cerah })} />
      <Geser label="Kontras" value={s.kontras} min={100} max={150} onChange={(kontras) => onUpdate({ kontras })} />
      <Saklar label="Progres baca" on={s.progres} onChange={(progres) => onUpdate({ progres })} />
      <Saklar label="Sembunyikan tombol saat scroll" on={s.autoSembunyi} onChange={(autoSembunyi) => onUpdate({ autoSembunyi })} />
      <Saklar label="Tombol samping" desc="Tombol melayang di kanan bawah" on={s.tombolSamping} onChange={(tombolSamping) => onUpdate({ tombolSamping })} />
      {s.tombolSamping && (
        <div className="space-y-3 pl-4">
          <Saklar label="Ke atas" on={s.tombolAtas} onChange={(tombolAtas) => onUpdate({ tombolAtas })} />
          <Saklar label="Beranda" on={s.tombolBeranda} onChange={(tombolBeranda) => onUpdate({ tombolBeranda })} />
          <Saklar label="Chat" on={s.tombolChat} onChange={(tombolChat) => onUpdate({ tombolChat })} />
          <Saklar label="Ke akhir chapter" on={s.tombolBawah} onChange={(tombolBawah) => onUpdate({ tombolBawah })} />
        </div>
      )}
      {gulir && <>
      <Saklar label="Tap untuk scroll" desc="Ketuk tepi layar untuk menggulir" on={s.tapScroll} onChange={(tapScroll) => onUpdate({ tapScroll })} />
      {s.tapScroll && (
        <div className="space-y-4 rounded-2xl border border-border p-4">
          <Saklar label="Animasi" on={s.animasiTap} onChange={(animasiTap) => onUpdate({ animasiTap })} />
          <Saklar label="Zona menu" desc="Bagian tengah untuk tampilkan tombol" on={s.zonaMenu} onChange={(zonaMenu) => onUpdate({ zonaMenu })} />
          <Saklar label="Tukar sisi" on={s.tukarSisi} onChange={(tukarSisi) => onUpdate({ tukarSisi })} />
          <Pilihan label="Zona tap" value={s.zonaTap} onChange={(zonaTap) => onUpdate({ zonaTap })}
            options={[['samping', 'Kiri / Kanan'], ['vertikal', 'Atas / Bawah']]} />
          <Pilihan label="Jarak" value={s.jarakTap} onChange={(jarakTap) => onUpdate({ jarakTap })}
            options={[[250, 'Pendek'], [500, 'Sedang'], [750, 'Jauh'], [0, '1 layar']]} />
          {s.jarakTap > 0 && <Stepper value={s.jarakTap} min={100} max={1500} step={50} unit="px" onChange={(jarakTap) => onUpdate({ jarakTap })} />}
          <Pilihan label="Kecepatan" value={s.kecepatanTap} onChange={(kecepatanTap) => onUpdate({ kecepatanTap })}
            options={[[600, 'Pelan'], [300, 'Normal'], [150, 'Cepat'], [0, 'Instan']]} />
        </div>
      )}
      <Pilihan label="Kecepatan auto scroll" value={s.autoScrollSpeed} onChange={(autoScrollSpeed) => onUpdate({ autoScrollSpeed })}
        options={[['lambat', 'Lambat'], ['normal', 'Normal'], ['cepat', 'Cepat'], ['kilat', 'Kilat']]} />
      <Pilihan label="Auto lanjut chapter" value={s.infinityChapter ? s.infinityDelay : -1}
        onChange={(d) => onUpdate(d === -1 ? { infinityChapter: false } : { infinityChapter: true, infinityDelay: d as ReaderSettings['infinityDelay'] })}
        options={[[-1, 'Mati'], [0, 'Instan'], [3, '3 dtk'], [5, '5 dtk']]} />
      {s.infinityChapter && <Stepper value={s.infinityDelay} min={0} max={30} step={1} unit="dtk" onChange={(infinityDelay) => onUpdate({ infinityDelay })} />}
      </>}
      <Saklar label="Preload chapter berikutnya" on={s.preload} onChange={(preload) => onUpdate({ preload })} />
      <Saklar label="Cubit buat zoom" on={s.pinchZoom} onChange={(pinchZoom) => onUpdate({ pinchZoom })} />
      <Saklar label="Muat halaman ringan" desc="Mati: 10 gambar pertama langsung dimuat. Selalu nyala di iPhone" on={s.lightMode} onChange={(lightMode) => onUpdate({ lightMode })} />
      <button type="button" className="w-full rounded-xl border border-rose-500/40 py-3 text-sm font-semibold text-rose-400"
        onClick={() => { onUpdate({ ...DEFAULT_READER_SETTINGS, mode: modeLocked ? s.mode : DEFAULT_READER_SETTINGS.mode }); }}>
        Reset pengaturan baca
      </button>
    </div>
  );
}
