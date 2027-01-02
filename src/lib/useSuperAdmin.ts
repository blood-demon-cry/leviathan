'use client';

// Hanya untuk tampilan. Izin sebenarnya dicek ulang di server (superAdmin.ts).
import { useEffect, useState } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase';
import { useSession } from '@/lib/useSession';

export function useSuperAdmin(): { admin: boolean; ready: boolean } {
  const { user, ready } = useSession();
  const [cek, setCek] = useState<{ id: string; admin: boolean } | null>(null);

  useEffect(() => {
    const db = getSupabaseBrowserClient();
    if (!db || !user) return;
    db.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data }) => {
      setCek({ id: user.id, admin: data?.role === 'super_admin' });
    });
  }, [user]);

  if (!ready) return { admin: false, ready: false };
  if (!user) return { admin: false, ready: true };
  return cek?.id === user.id ? { admin: cek.admin, ready: true } : { admin: false, ready: false };
}
