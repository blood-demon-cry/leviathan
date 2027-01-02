'use client';

import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { AuthModal } from '@/components/auth/AuthModal';
import { Avatar } from '@/components/comments/Avatar';
import { signOutUser } from '@/lib/auth';
import { useSession } from '@/lib/useSession';

export function AccountCard() {
  const { user } = useSession();
  const [authOpen, setAuthOpen] = useState(false);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
      {user ? (
        <p className="min-w-0 flex-1 truncate text-sm text-text">{user.email}</p>
      ) : (
        <>
          <Avatar name="Pembaca Lokal" url={null} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold text-text">Pembaca Lokal</h1>
            <p className="truncate text-xs text-muted">Mode perangkat • belum terhubung akun</p>
          </div>
        </>
      )}
      {user ? (
        <button
          type="button"
          onClick={() => signOutUser()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-text"
        >
          <LogOut className="h-3.5 w-3.5" /> Keluar
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white"
        >
          <LogIn className="h-3.5 w-3.5" /> Masuk
        </button>
      )}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
