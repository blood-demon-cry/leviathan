'use client';

import { useState } from 'react';
import { BookOpen, Crown, Flame, Heart, Library, MessageCircle, MessagesSquare, Megaphone, PenLine, Shield, Sprout, Users, type LucideIcon } from 'lucide-react';
import { Lembar } from '@/components/ui/Lembar';

export interface DataLencana {
  role: string; created_at: string; bab: number; komentar: number; pesan: number; pengikut: number;
  reaksi?: number; postingan?: number;
}

const EMAS = '#f5b301';
const AKSEN = 'rgb(var(--primary-light))';
const HEKS = 'polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)';

/** Semua dihitung dari aktivitas nyata, tidak disimpan. */
function semua(p: DataLencana) {
  const hari = Math.floor((Date.now() - new Date(p.created_at).getTime()) / 86_400_000);
  const satu = (nama: string, Icon: LucideIcon, punya: number, butuh: number, syarat: string, emas = false) =>
    ({ nama, Icon, syarat, dapat: punya >= butuh, maju: `${Math.max(0, Math.min(punya, butuh))}/${butuh}`, warna: emas ? EMAS : AKSEN });
  return [
    satu('Penjaga', Shield, p.role === 'admin' || p.role === 'super_admin' ? 1 : 0, 1, 'Jadi admin Leviathan', true),
    satu('Maraton', Flame, p.bab, 1000, 'Baca 1.000 bab', true),
    satu('Veteran', Crown, hari, 365, 'Bergabung 365 hari', true),
    satu('Kutu buku', Library, p.bab, 100, 'Baca 100 bab', true),
    satu('Disukai', Heart, p.reaksi ?? 0, 25, 'Dapat 25 suka di komentar'),
    satu('Komentator', MessagesSquare, p.komentar, 25, 'Tulis 25 komentar'),
    satu('Suara lobby', Megaphone, p.pesan, 100, 'Kirim 100 pesan chat'),
    satu('Penulis', PenLine, p.postingan ?? 0, 5, 'Buat 5 postingan'),
    satu('Dikenal', Users, p.pengikut, 10, 'Punya 10 pengikut'),
    satu('Buka suara', MessageCircle, p.komentar, 1, 'Tulis komentar pertama'),
    satu('Pembaca', BookOpen, p.bab, 1, 'Baca bab pertama'),
    satu('Pendatang', Sprout, 1, 1, 'Buat akun'),
  ];
}

const Heks = ({ Icon, warna, dapat }: { Icon: LucideIcon; warna: string; dapat: boolean }) => (
  <span className="flex h-9 w-8 shrink-0 items-center justify-center p-[2px]" style={{ clipPath: HEKS, background: dapat ? warna : 'rgb(var(--border))' }}>
    <span className="flex h-full w-full items-center justify-center bg-surface" style={{ clipPath: HEKS, color: dapat ? warna : 'rgb(var(--muted))' }}>
      <Icon className="h-4 w-4" />
    </span>
  </span>
);

export function Lencana({ data }: { data: DataLencana }) {
  const [buka, setBuka] = useState(false);
  const daftar = semua(data);
  const punya = daftar.filter((l) => l.dapat);
  return (
    <>
      <button type="button" onClick={() => setBuka(true)} className="flex items-center gap-1.5 text-left">
        {punya.slice(0, 5).map((l) => <Heks key={l.nama} {...l} />)}
        <span className="ml-1 text-xs text-muted">{punya.length}/{daftar.length} lencana</span>
      </button>
      {buka && (
        <Lembar judul={`Lencana ${punya.length}/${daftar.length}`} onTutup={() => setBuka(false)}>
          {daftar.map((l) => (
            <div key={l.nama} className="flex items-center gap-3">
              <Heks {...l} />
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${l.dapat ? 'text-text' : 'text-muted'}`}>{l.nama}</p>
                <p className="text-xs text-muted">{l.syarat}</p>
              </div>
              <span className="text-xs text-muted">{l.dapat ? 'Didapat' : l.maju}</span>
            </div>
          ))}
        </Lembar>
      )}
    </>
  );
}
