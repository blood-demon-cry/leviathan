import { Bookmark, Download, History, List } from 'lucide-react';

const TABS = [
  { key: 'bookmark', label: 'Bookmark', icon: Bookmark, href: '/pustaka' },
  { key: 'riwayat', label: 'Riwayat', icon: History, href: '/pustaka?tab=riwayat' },
  { key: 'antrean', label: 'Antrean', icon: List, href: '/pustaka?tab=antrean' },
  { key: 'unduhan', label: 'Unduhan', icon: Download, href: '/unduhan' },
] as const;

export type TabKey = (typeof TABS)[number]['key'];

/** Dipakai /pustaka dan /unduhan. Pindah halaman pakai <a> supaya tetap jalan saat offline. */
export function TabKoleksi({ aktif, onPilih }: { aktif: TabKey; onPilih?: (key: Exclude<TabKey, 'unduhan'>) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1 rounded-2xl border border-border bg-surface p-1">
      {TABS.map(({ key, label, icon: Icon, href }) => {
        const kelas = `flex flex-col items-center gap-1 rounded-xl py-2 text-[0.6875rem] font-semibold ${aktif === key ? 'bg-primary text-white' : 'text-muted'}`;
        const isi = <><Icon className="h-4 w-4" />{label}</>;
        return onPilih && key !== 'unduhan' ? (
          <button key={key} type="button" aria-pressed={aktif === key} onClick={() => onPilih(key)} className={kelas}>{isi}</button>
        ) : (
          <a key={key} href={href} aria-current={aktif === key ? 'page' : undefined} className={kelas}>{isi}</a>
        );
      })}
    </div>
  );
}
