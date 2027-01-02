'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronsDown, Home, MessageCircle } from 'lucide-react';
import type { ChapterData, ChapterSummary } from '@/types/comic';
import { getProxiedImageUrl } from '@/lib/image';
import {
  addHistory,
  DEFAULT_READER_SETTINGS,
  getReaderSettings,
  isBookmarked,
  saveReaderSettings,
  toggleBookmark,
  type AutoScrollSpeed,
  type ReaderSettings,
} from '@/lib/storage';
import { buildChapterHref, buildDetailHref } from '@/lib/utils';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useReactions } from '@/lib/useReactions';
import { useSession } from '@/lib/useSession';
import { AuthModal } from '@/components/auth/AuthModal';
import { ReaderTopBar } from './ReaderTopBar';
import { ReaderBottomBar } from './ReaderBottomBar';
import { ReaderSettingsDrawer } from './ReaderSettingsDrawer';
import { ChapterListDrawer } from './ChapterListDrawer';
import { ShareDrawer } from './ShareDrawer';
import { ReportChapterDrawer } from './ReportChapterDrawer';
import { EndOfChapterCard } from './EndOfChapterCard';
import { CommentDrawer } from './CommentDrawer';

interface ReaderClientProps {
  chapterData: ChapterData;
  comicTitle: string;
  comicSlug: string;
  comicCover: string;
  comicType?: string;
  chapters: ChapterSummary[];
}

const SPEED_PX_PER_TICK: Record<AutoScrollSpeed, number> = {
  lambat: 1,
  normal: 2,
  cepat: 4,
  kilat: 7,
};

type ActiveDrawer =
  | null
  | 'settings'
  | 'chapters'
  | 'share'
  | 'report'
  | 'comments';

export function ReaderClient({
  chapterData,
  comicTitle,
  comicSlug,
  comicCover,
  comicType,
  chapters,
}: ReaderClientProps) {
  const router = useRouter();
  const [stored, setSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  // Manhwa/Manhua cuma bisa dibaca mode Gulir
  const modeLocked = /manhwa|manhua/i.test(comicType || '');
  const settings: ReaderSettings = modeLocked ? { ...stored, mode: 'gulir' } : stored;
  const [guideOpen, setGuideOpen] = useState(false);
  const [showBars, setShowBars] = useState(true);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [drawer, setDrawer] = useState<ActiveDrawer>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const userId = useSession().user?.id ?? null;
  const openAuth = useCallback(() => setAuthOpen(true), []);
  const reactions = useReactions(
    { source: chapterData.source, comicSlug, chapterSlug: chapterData.slug },
    userId,
    openAuth
  );

  const detailHref = buildDetailHref(chapterData.source, comicSlug);

  // Qi masuk diam-diam setelah 30 detik benar-benar membaca (tanpa notifikasi)
  useEffect(() => {
    if (!userId) return;
    let seconds = 0;
    const chapter = { p_source: chapterData.source, p_chapter: chapterData.slug };
    getSupabaseBrowserClient()?.rpc('mulai_baca', chapter).then();
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible' || ++seconds < 30) return;
      clearInterval(timer);
      await getSupabaseBrowserClient()?.rpc('read_chapter', chapter);
    }, 1000);
    return () => clearInterval(timer);
  }, [chapterData.source, chapterData.slug, userId]);
  const prevHref = chapterData.prev
    ? buildChapterHref(chapterData.source, chapterData.prev.slug)
    : null;
  const nextHref = chapterData.next
    ? buildChapterHref(chapterData.source, chapterData.next.slug)
    : null;

  // Jumlah komentar harus tampil sebelum drawer pernah dibuka
  useEffect(() => {
    getSupabaseBrowserClient()
      ?.from('chapter_comments')
      .select('id', { count: 'exact', head: true })
      .eq('source', chapterData.source)
      .eq('comic_slug', comicSlug)
      .eq('chapter_slug', chapterData.slug)
      .then(({ count }) => setCommentCount(count ?? 0));
  }, [chapterData.source, chapterData.slug, comicSlug]);

  useEffect(() => {
    const saved = getReaderSettings();
    // iPhone rawan crash di chapter panjang
    setSettings(/iPhone/.test(navigator.userAgent) ? { ...saved, lightMode: true } : saved);
    setBookmarked(isBookmarked(chapterData.source, comicSlug));
    addHistory({
      source: chapterData.source,
      slug: comicSlug,
      judul: comicTitle,
      cover: comicCover,
      chapterSlug: chapterData.slug,
      chapterTitle: chapterData.judul || 'Chapter',
    });
  }, [chapterData, comicSlug, comicTitle, comicCover]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveReaderSettings(next);
      return next;
    });
  }, []);

  const [progres, setProgres] = useState(0);
  const gulirTapSampai = useRef(0);
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgres(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0);
      // lastY baru digeser setelah ambang lewat, supaya scroll pelan tetap terhitung
      if (Date.now() < gulirTapSampai.current) lastY = window.scrollY;
      else if (Math.abs(window.scrollY - lastY) > 12) {
        if (settings.autoSembunyi) setShowBars(false);
        lastY = window.scrollY;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [settings.autoSembunyi]);

  useEffect(() => {
    if (!settings.preload || !nextHref || !chapterData.next) return;
    router.prefetch(nextHref);
    // Unduh gambar awal chapter berikutnya supaya langsung tampil saat pindah
    const batal = new AbortController();
    fetch(`/api/chapter?${new URLSearchParams({ source: chapterData.source, slug: chapterData.next.slug })}`, { signal: batal.signal })
      .then((r) => r.json())
      .then(({ gambar }: { gambar: string[] }) => gambar.slice(0, 8).forEach((src) => { new Image().src = getProxiedImageUrl(src); }))
      .catch(() => {});
    return () => batal.abort();
  }, [settings.preload, nextHref, router, chapterData.source, chapterData.next?.slug]);

  const tapScrollBy = (jarak: number) => {
    const durasi = settings.animasiTap ? settings.kecepatanTap : 0;
    gulirTapSampai.current = Date.now() + durasi + 150;
    if (!durasi) return window.scrollBy({ top: jarak, behavior: 'instant' });
    let mulai: number | null = null;
    let lalu = 0;
    const frame = (t: number) => {
      mulai ??= t;
      const k = Math.min(1, (t - mulai) / durasi);
      const posisi = Math.round(jarak * k * (2 - k));
      window.scrollBy({ top: posisi - lalu, behavior: 'instant' });
      lalu = posisi;
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  // Autoscroll loop
  useEffect(() => {
    if (!autoScrolling || settings.mode !== 'gulir') return;
    const step = SPEED_PX_PER_TICK[settings.autoScrollSpeed];
    const id = window.setInterval(() => {
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setAutoScrolling(false);
        return;
      }
      window.scrollBy({ top: step, behavior: 'instant' });
    }, 16);
    return () => window.clearInterval(id);
  }, [autoScrolling, settings.mode, settings.autoScrollSpeed]);

  // Auto lanjut: baru dianggap selesai kalau pembaca benar-benar sampai bawah.
  // Sebelum gambar dimuat halamannya pendek, jadi kartu akhir sudah terlihat dari awal.
  const [diAkhir, setDiAkhir] = useState(false);
  useEffect(() => {
    if (!settings.infinityChapter || !nextHref || settings.mode !== 'gulir') {
      setDiAkhir(false);
      return;
    }
    const cek = () => {
      const kartu = endRef.current?.getBoundingClientRect();
      const halaman = canvasRef.current?.querySelectorAll('img');
      const terakhir = halaman?.[halaman.length - 1];
      if (!kartu || !terakhir) return;
      const terlihat = Math.min(kartu.bottom, window.innerHeight) - Math.max(kartu.top, 0);
      setDiAkhir(window.scrollY > 200 && terakhir.complete && terlihat >= kartu.height * 0.4);
    };
    const canvas = canvasRef.current;
    window.addEventListener('scroll', cek, { passive: true });
    canvas?.addEventListener('load', cek, true);
    canvas?.addEventListener('error', cek, true);
    return () => {
      window.removeEventListener('scroll', cek);
      canvas?.removeEventListener('load', cek, true);
      canvas?.removeEventListener('error', cek, true);
    };
  }, [settings.infinityChapter, settings.mode, nextHref]);

  // Hitung mundur berhenti selama ada panel yang dibuka
  const adaPanel = drawer !== null || authOpen;
  useEffect(() => {
    setCountdown(diAkhir && !adaPanel ? settings.infinityDelay : null);
  }, [diAkhir, adaPanel, settings.infinityDelay]);

  useEffect(() => {
    if (countdown === null || !nextHref) return;
    if (countdown <= 0) {
      router.replace(nextHref);
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown, nextHref, router]);

  const handleBookmark = () => {
    const next = toggleBookmark({
      source: chapterData.source,
      slug: comicSlug,
      judul: comicTitle,
      cover: comicCover,
    });
    setBookmarked(next);
  };

  const images = chapterData.gambar;
  const filterGambar = settings.cerah === 100 && settings.kontras === 100
    ? undefined
    : { filter: `brightness(${settings.cerah}%) contrast(${settings.kontras}%)` };
  const nextMeta = chapters.find((c) => c.slug === chapterData.next?.slug);
  const next = nextHref
    ? { href: nextHref, title: nextMeta?.judul || 'Chapter berikutnya', update: nextMeta?.update || '' }
    : null;

  return (
    <div className="relative -mx-4 -my-4 min-h-screen bg-bg pb-24"
      style={{ background: { tema: undefined, hitam: '#000', abu: '#5f5f5f', putih: '#fff' }[settings.latar] }}>
      <ReaderTopBar
        visible={showBars}
        detailHref={detailHref}
        comicTitle={comicTitle}
        chapterTitle={chapterData.judul || chapterData.slug}
        bookmarked={bookmarked}
        onToggleBookmark={handleBookmark}
        onOpenReport={() => setDrawer('report')}
        onOpenShare={() => setDrawer('share')}
      />

      {/* Canvas Reader */}
      <div
        ref={canvasRef}
        className="mx-auto max-w-3xl pt-14"
        onClick={(e) => {
          const pos = settings.zonaTap === 'samping' ? e.clientX / window.innerWidth : e.clientY / window.innerHeight;
          const menu = settings.zonaMenu ? pos >= 1 / 3 && pos <= 2 / 3 : !showBars;
          if (!settings.tapScroll || settings.mode !== 'gulir' || menu) return setShowBars((v) => !v);
          const maju = (pos >= 0.5) !== settings.tukarSisi;
          const jarak = settings.jarakTap || window.innerHeight;
          tapScrollBy(maju ? jarak : -jarak);
        }}
        style={{
          touchAction: settings.pinchZoom ? 'pan-x pan-y pinch-zoom' : 'pan-x pan-y',
        }}
      >
        {images.length === 0 ? (
          <div className="px-4 py-20 text-center text-sm text-muted">
            Tidak ada gambar di chapter ini.
          </div>
        ) : settings.mode === 'gulir' ? (
          <div className={`mx-auto flex w-[var(--w-hp)] flex-col md:w-[var(--w-pc)] ${settings.celah ? 'gap-3' : ''}`}
            style={{ '--w-hp': `${settings.lebar}%`, '--w-pc': `${settings.lebarPc}%` } as React.CSSProperties}>
            {images.map((src, i) => (
              <img
                key={`${i}-${src}`}
                src={getProxiedImageUrl(src)}
                alt={`Halaman ${i + 1}`}
                loading={settings.lightMode || i > 9 ? 'lazy' : 'eager'}
                decoding="async"
                className="w-full select-none bg-surface object-contain"
                style={filterGambar}
              />
            ))}
          </div>
        ) : (
          <div className="flex min-h-[75vh] flex-col items-center justify-center px-2">
            <img
              src={getProxiedImageUrl(images[currentPage])}
              alt={`Halaman ${currentPage + 1}`}
              className="max-h-[82vh] w-[var(--w-hp)] rounded-lg bg-surface object-contain md:w-[var(--w-pc)]"
              style={{ '--w-hp': `${settings.lebar}%`, '--w-pc': `${settings.lebarPc}%`, filter: `brightness(${settings.cerah}%) contrast(${settings.kontras}%)` } as React.CSSProperties}
            />
            <div
              className={`mt-4 flex items-center gap-4 ${settings.arah === 'rtl' ? 'flex-row-reverse' : ''}`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={currentPage <= 0}
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="text-xs text-muted">
                {currentPage + 1} / {images.length}
              </span>
              <button
                type="button"
                disabled={currentPage >= images.length - 1}
                onClick={() =>
                  setCurrentPage((p) => Math.min(images.length - 1, p + 1))
                }
                className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* End of Chapter Card */}
      <div ref={endRef} className="mx-auto mt-8 max-w-xl px-4">
        <EndOfChapterCard
          chapterTitle={chapterData.judul}
          comicCover={comicCover}
          detailHref={detailHref}
          next={next}
          countdown={countdown}
          commentCount={commentCount}
          reactions={reactions}
          onOpenChapters={() => setDrawer('chapters')}
          onOpenComments={() => setDrawer('comments')}
        />
      </div>

      <ReaderBottomBar
        visible={showBars}
        prevHref={prevHref}
        nextHref={nextHref}
        autoScrolling={autoScrolling}
        commentCount={commentCount}
        onOpenChapters={() => setDrawer('chapters')}
        onToggleAutoScroll={() => {
          if (settings.mode !== 'gulir') updateSettings({ mode: 'gulir' });
          setAutoScrolling((v) => !v);
        }}
        onOpenSettings={() => setDrawer('settings')}
        onOpenComments={() => setDrawer('comments')}
      />

      <ReaderSettingsDrawer
        open={drawer === 'settings'}
        settings={settings}
        modeLocked={modeLocked}
        onOpenGuide={() => {
          setDrawer(null);
          setGuideOpen(true);
        }}
        onClose={() => setDrawer(null)}
        onUpdate={updateSettings}
        onModeChange={(mode) => {
          setAutoScrolling(false);
          updateSettings({ mode });
        }}
      />

      <ChapterListDrawer
        open={drawer === 'chapters'}
        source={chapterData.source}
        comicSlug={comicSlug}
        currentSlug={chapterData.slug}
        chapters={chapters}
        onClose={() => setDrawer(null)}
      />

      <ShareDrawer
        open={drawer === 'share'}
        title={`${comicTitle} — ${chapterData.judul}`}
        subtitle={chapterData.judul}
        onClose={() => setDrawer(null)}
      />

      <ReportChapterDrawer
        open={drawer === 'report'}
        source={chapterData.source}
        comicSlug={comicSlug}
        chapterSlug={chapterData.slug}
        subtitle={`${comicTitle} · ${chapterData.judul}`}
        onClose={() => setDrawer(null)}
      />

      <CommentDrawer
        open={drawer === 'comments'}
        source={chapterData.source}
        comicSlug={comicSlug}
        chapterSlug={chapterData.slug}
        onClose={() => setDrawer(null)}
        onCountChange={setCommentCount}
        userId={userId}
        reactions={reactions}
        onRequireAuth={openAuth}
      />

      {settings.progres && (
        <div className="fixed left-0 top-0 z-50 h-1 bg-primary" style={{ width: `${settings.mode === 'gulir' ? progres : ((currentPage + 1) / Math.max(1, images.length)) * 100}%` }} />
      )}

      {showBars && settings.tombolSamping && (
        <div className="fixed bottom-20 right-3 z-30 flex flex-col gap-2">
          {settings.tombolAtas && (
            <button type="button" aria-label="Ke atas" onClick={() => window.scrollTo({ top: 0 })} className="rounded-full border border-border bg-surface/90 p-3 text-text"><ArrowUp className="h-5 w-5" /></button>
          )}
          {settings.tombolBeranda && (
            <button type="button" aria-label="Ke beranda" onClick={() => router.push('/')} className="rounded-full border border-border bg-surface/90 p-3 text-text"><Home className="h-5 w-5" /></button>
          )}
          {settings.tombolChat && (
            <button type="button" aria-label="Buka chat" onClick={() => router.push('/chat')} className="rounded-full border border-border bg-surface/90 p-3 text-text"><MessageCircle className="h-5 w-5" /></button>
          )}
          {settings.tombolBawah && (
          <button type="button" aria-label="Ke akhir chapter"
            onClick={() => endRef.current?.scrollIntoView()}
            className="rounded-full border border-border bg-surface/90 p-3 text-primary-light">
            <ChevronsDown className="h-5 w-5" />
          </button>
          )}
        </div>
      )}

      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6" onClick={() => setGuideOpen(false)}>
          <div className="w-full max-w-sm space-y-2 rounded-2xl border border-border bg-surface p-5 text-sm text-text">
            <h2 className="font-bold">Panduan halaman baca</h2>
            <p>Ketuk halaman: tampilkan atau sembunyikan tombol.</p>
            <p>Chapter: daftar chapter. Auto: gulir otomatis. Mode: pengaturan baca. Komentar: diskusi chapter.</p>
            <p>Panah kiri dan kanan: pindah chapter. Titik tiga di atas: laporkan atau bagikan.</p>
            <p className="text-xs text-muted">Ketuk di mana saja untuk menutup.</p>
          </div>
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}