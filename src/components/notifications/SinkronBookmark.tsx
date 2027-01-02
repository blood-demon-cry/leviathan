'use client';

import { useEffect } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';
import { getBookmarks } from '@/lib/storage';
import { chapterNumber, titleKey } from '@/lib/dedupe';

/** Mengirim daftar bookmark ke server supaya chapter barunya bisa dikabari. */
export function SinkronBookmark() {
  const id = useSession().user?.id;

  useEffect(() => {
    if (!id) return;
    const kunciSimpan = `leviathan_ikuti:${id}`;
    const sinkron = async () => {
      let lama: string[] = [];
      try { lama = JSON.parse(localStorage.getItem(kunciSimpan) || '[]'); } catch {}
      const kini = new Map(getBookmarks().map((b) => [titleKey(b.judul), chapterNumber({ chapterTerbaru: b.chapterTerbaru || '', jumlahChapter: undefined })]));
      kini.delete('');
      const tambah = [...kini].filter(([k]) => !lama.includes(k)).map(([kunci, angka]) => ({ kunci, angka }));
      const hapus = lama.filter((k) => !kini.has(k));
      if (!tambah.length && !hapus.length) return;
      const res = await getSupabaseBrowserClient()?.rpc('sinkron_ikuti', { p_tambah: tambah, p_hapus: hapus });
      if (res && !res.error) localStorage.setItem(kunciSimpan, JSON.stringify([...kini.keys()]));
    };
    sinkron();
    window.addEventListener('lv-bookmark', sinkron);
    return () => window.removeEventListener('lv-bookmark', sinkron);
  }, [id]);

  return null;
}
