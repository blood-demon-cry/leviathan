'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Loader2, Music } from 'lucide-react';
import { useSession } from '@/lib/useSession';
import { RoomDalam } from './RoomDalam';
import { RoomLobi } from './RoomLobi';
import { useRoom } from './useRoom';

/** Dipasang di layout supaya suara tetap jalan saat pindah halaman; tampilan penuhnya hanya di /room. */
export function RoomMusik() {
  const diRoom = usePathname() === '/room';
  const [buka, setBuka] = useState(false);
  const [kodeLink, setKodeLink] = useState('');
  const { user, ready } = useSession();
  const room = useRoom(user, diRoom);
  const { masuk } = room;

  useEffect(() => {
    setBuka(false);
    if (diRoom) setKodeLink((new URLSearchParams(location.search).get('k') || '').toUpperCase());
  }, [diRoom]);

  // Beri tahu pemutar musik biasa supaya berhenti dan tidak menimpa suara room
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('room-musik', { detail: masuk }));
  }, [masuk]);

  useEffect(() => {
    if (ready && !user && masuk) room.keluar();
  }, [ready, user, masuk]);

  if (!diRoom) {
    if (!masuk) return null;
    return (
      <div className="fixed left-0 top-[40dvh] z-40 flex items-center">
        <button onClick={() => setBuka(!buka)} aria-label="Room Music" className="relative flex h-[72px] w-6 items-center justify-center rounded-r-2xl border border-l-0 border-primary bg-surface shadow-lg">
          <Music className="h-3.5 w-3.5 animate-pulse text-primary-light" />
          {!!room.belumBaca && <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[0.625rem] font-bold text-white">{room.belumBaca > 9 ? '9+' : room.belumBaca}</span>}
        </button>
        {buka && (
          <div className="ml-2 w-56 rounded-2xl border border-border bg-surface p-3 shadow-2xl">
            <p className="line-clamp-2 text-xs font-semibold">{room.keadaan?.lagu.title || 'Menunggu lagu…'}</p>
            <Link href={`/room?k=${room.kode}`} className="mt-2 block rounded-full bg-primary py-2 text-center text-xs font-semibold text-white">Kembali ke room</Link>
          </div>
        )}
      </div>
    );
  }

  if (!ready) return <div className="flex justify-center py-20"><Loader2 className="animate-spin" /></div>;
  if (!user) return <div className="px-4 py-20 text-center text-sm">Login dulu untuk masuk Room Music. <Link href="/profil" className="text-primary-light underline">Ke Profil</Link></div>;

  return (
    <div className="mx-auto max-w-md space-y-3 pb-28">
      {masuk ? <RoomDalam room={room} /> : <RoomLobi key={kodeLink} room={room} kodeAwal={kodeLink} />}
    </div>
  );
}
