'use client';

import { useState } from 'react';
import { Check, Folder, Plus } from 'lucide-react';
import { Lembar } from '@/components/ui/Lembar';
import { getGroups, saveGroups } from '@/lib/storage';

export function PilihGrup({ id, onTutup }: { id: string; onTutup: () => void }) {
  const [groups, setGroups] = useState(getGroups);
  const [pilih, setPilih] = useState(() => groups.filter((g) => g.isi.includes(id)).map((g) => g.nama));
  const [baru, setBaru] = useState<string | null>(null);

  const simpan = () => {
    const nama = baru?.trim();
    const semua = nama && !groups.some((g) => g.nama === nama) ? [...groups, { nama, isi: [] }] : groups;
    saveGroups(semua.map((g) => ({
      nama: g.nama,
      isi: pilih.includes(g.nama) || g.nama === nama ? [...new Set([...g.isi, id])] : g.isi.filter((x) => x !== id),
    })));
    setGroups(semua);
    onTutup();
  };

  const kartu = 'flex h-24 w-20 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl border p-2 text-[0.6875rem] font-semibold';
  return (
    <Lembar judul="Pilih grup bookmark" onTutup={onTutup}>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        <button type="button" onClick={() => setBaru(baru === null ? '' : null)} className={`${kartu} border-primary bg-primary/10 text-primary-light`}>
          <Plus className="h-5 w-5" /> Grup baru
        </button>
        {groups.map((g) => {
          const on = pilih.includes(g.nama);
          return (
            <button key={g.nama} type="button" aria-pressed={on} onClick={() => setPilih(on ? pilih.filter((x) => x !== g.nama) : [...pilih, g.nama])} className={`${kartu} ${on ? 'border-primary bg-primary/20 text-text' : 'border-border text-muted'}`}>
              {on ? <Check className="h-5 w-5 text-primary-light" /> : <Folder className="h-5 w-5" />}
              <span className="w-full truncate">{g.nama}</span>
            </button>
          );
        })}
      </div>
      {baru !== null && (
        <input autoFocus value={baru} maxLength={30} onChange={(e) => setBaru(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && simpan()} placeholder="Nama grup" className="w-full rounded-xl border border-border bg-bg px-3 py-3 text-sm text-text" />
      )}
      <button type="button" onClick={simpan} className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-white">Simpan</button>
    </Lembar>
  );
}
