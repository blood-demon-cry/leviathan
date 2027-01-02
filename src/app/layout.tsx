import { Hadir } from '@/components/profil/Hadir';
import { FramePicker } from '@/components/profil/FramePicker';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { applyPrefs, PREFS_KEY } from '@/lib/prefs';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { MusicPlayer } from '@/components/musik/MusicPlayer';
import { RoomMusik } from '@/components/musik/RoomMusik';
import { Footer } from '@/components/layout/Footer';
import { SinkronBookmark } from '@/components/notifications/SinkronBookmark';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Leviathan — Baca Manga, Manhwa & Manhua',
  description: 'Platform baca komik gratis tanpa iklan.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{(${applyPrefs.toString()})(JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}'))}catch(e){}` }} />
      </head>
      <body className="min-h-screen bg-bg font-sans text-text antialiased">
        <Header />
        <main className="mx-auto min-h-[calc(100vh-3.5rem)] max-w-5xl px-4 py-4">
          {children}<RoomMusik /><FramePicker />
        </main>
        <Footer />
        <BottomNav />
        <MusicPlayer />
        <SinkronBookmark />
        <Hadir />
      </body>
    </html>
  );
}