import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag, unstable_cache } from 'next/cache';
import { antreanRadio } from '@/lib/ytqueue';

// Perantara ke API musik: browser tidak kena CORS, dan ganti API cukup di file ini.
const API_CARI = 'https://api.azbry.com/api/search/yts';
const API_PUTAR = 'https://api.azbry.com/api/download/ytplay'; // menerima judul, membalas link mp3
// Jangan pasang dynamic = 'force-dynamic' di sini: Next jadi melewati unstable_cache. Route ini tetap dinamis karena membaca query.
export const maxDuration = 60;

const UMUR = 10 * 60; // detik
type Simpanan = { link: string[]; sampai: number };

// Dua lapis: memori instance ini, lalu Data Cache Vercel yang dipakai bersama semua instance.
const ingatan = new Map<string, Simpanan>();

async function mintaLink(judul: string): Promise<Simpanan> {
  const r = await fetch(`${API_PUTAR}?q=${encodeURIComponent(judul)}`, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
  const j = await r.json();
  if (!r.ok || !j.status) throw new Error(`API ${r.status}: ${j.message || j.error || 'gagal'}`);
  const link: string | undefined = j.result?.download;
  if (!link?.startsWith('https://')) throw new Error('API tidak memberi link mp3');
  return { link: [link], sampai: Date.now() + UMUR * 1000 };
}

// Judul ikut jadi kunci cache, supaya judul asal-asalan tidak menimpa lagu milik orang lain
const dariCache = (id: string, judul: string) =>
  unstable_cache(() => mintaLink(judul), ['musik-mp3', id, judul], { revalidate: UMUR, tags: [`musik-${id}`] })();

// segar = link simpanan ternyata mati, minta yang baru ke API
async function ambilLink(id: string, judul: string, segar = false): Promise<{ link: string[]; lama: boolean }> {
  if (!segar) {
    const ada = ingatan.get(id + judul);
    if (ada && ada.sampai > Date.now()) return { link: ada.link, lama: true };
    const mulai = Date.now();
    const c = await dariCache(id, judul);
    if (c.sampai > Date.now()) {
      ingatan.set(id + judul, c);
      return { link: c.link, lama: c.sampai < mulai + UMUR * 1000 }; // dibuat sebelum permintaan ini
    }
  } else revalidateTag(`musik-${id}`);
  const baru = await mintaLink(judul);
  ingatan.set(id + judul, baru);
  return { link: baru.link, lama: false };
}

// Audio dialirkan lewat server ini, supaya link yang terikat ke server atau dikirim sebagai unduhan tetap bisa diputar.
// Kalau sumber tidak melayani Range, potong sendiri supaya lagu tetap bisa digeser (Room Music butuh ini).
async function potong(r: Response, range: string, h: Headers): Promise<Response | null> {
  const m = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!m) return null;
  let isi = r.body!;
  let total = r.headers.has('content-encoding') ? 0 : Number(r.headers.get('content-length'));
  if (!total) {
    const semua = await r.arrayBuffer(); // ukuran tidak diberi tahu: unduh dulu
    total = semua.byteLength;
    isi = new Response(semua).body!;
  }
  const awal = Number(m[1]);
  const akhir = Math.min(m[2] ? Number(m[2]) : total - 1, total - 1);
  h.set('accept-ranges', 'bytes');
  if (awal > akhir) {
    await isi.cancel();
    h.set('content-range', `bytes */${total}`);
    h.delete('content-length');
    return new Response(null, { status: 416, headers: h });
  }
  h.set('content-range', `bytes ${awal}-${akhir}/${total}`);
  h.set('content-length', String(akhir - awal + 1));
  let posisi = 0;
  const saring = new TransformStream<Uint8Array, Uint8Array>({
    transform(bagian, keluar) {
      const dari = Math.max(awal - posisi, 0);
      const sampai = Math.min(akhir + 1 - posisi, bagian.length);
      if (sampai > dari) keluar.enqueue(bagian.subarray(dari, sampai));
      posisi += bagian.length;
      if (posisi > akhir) keluar.terminate();
    },
  });
  return new Response(isi.pipeThrough(saring), { status: 206, headers: h });
}

async function alirkan(id: string, judul: string, range: string | null, segar = false): Promise<Response> {
  let sebab = '';
  const { link: daftar, lama } = await ambilLink(id, judul, segar);
  for (const link of daftar) {
    const batas = new AbortController();
    const t = setTimeout(() => batas.abort(), 25000); // hanya menunggu jawaban pertama, bukan seluruh lagu
    try {
      const r = await fetch(link, { cache: 'no-store', signal: batas.signal, headers: range ? { Range: range } : {} });
      const jenis = r.headers.get('content-type') || '';
      if (!r.ok || !r.body || /json|text\//.test(jenis)) {
        sebab = `link audio ${r.status} ${jenis}`;
        await r.body?.cancel();
        continue;
      }
      const h = new Headers({ 'Content-Type': jenis.startsWith('audio/') ? jenis : 'audio/mpeg', 'Cache-Control': 'no-store' });
      for (const k of ['content-length', 'content-range', 'accept-ranges']) {
        const v = r.headers.get(k);
        if (v) h.set(k, v);
      }
      if (range && r.status === 200) {
        const sebagian = await potong(r, range, h);
        if (sebagian) return sebagian;
      }
      return new Response(r.body, { status: r.status, headers: h });
    } catch (e) {
      sebab = String(e);
    } finally {
      clearTimeout(t);
    }
  }
  ingatan.delete(id + judul);
  if (lama) return alirkan(id, judul, range, true); // link simpanan sudah mati: minta yang baru sekali
  throw new Error(sebab);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim();
  const id = req.nextUrl.searchParams.get('id') || '';
  const judul = req.nextUrl.searchParams.get('judul')?.trim().slice(0, 150) || '';
  const radio = req.nextUrl.searchParams.get('antrean') || '';
  if (/^[\w-]{11}$/.test(radio)) {
    // Gagal = daftar kosong, pemutar lalu memakai pencarian artis
    const daftar = await antreanRadio(radio).catch(() => []);
    return NextResponse.json(daftar, { headers: { 'Cache-Control': daftar.length ? 's-maxage=600' : 'no-store' } });
  }
  if (!q && (!/^[\w-]{11}$/.test(id) || !judul)) return NextResponse.json({ error: 'Parameter salah' }, { status: 400 });

  try {
    if (!q && req.nextUrl.searchParams.has('siapkan')) {
      await ambilLink(id, judul);
      return new Response(null, { status: 204 });
    }
    if (!q) return await alirkan(id, judul, req.headers.get('range'));
    const r = await fetch(`${API_CARI}?q=${encodeURIComponent(q.slice(0, 100))}`, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
    const j = await r.json();
    if (!r.ok || !j.status) throw new Error();
    return NextResponse.json(j.result, { headers: { 'Cache-Control': 's-maxage=600' } });
  } catch (e) {
    const detail = e instanceof Error ? e.message : '';
    return NextResponse.json({ error: 'API musik sedang bermasalah', detail }, { status: 502 });
  }
}
