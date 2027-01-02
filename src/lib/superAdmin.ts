// Khusus server: pastikan request datang dari akun super_admin.
import { createClient } from '@supabase/supabase-js';

/** Token login Supabase diverifikasi ke server auth, lalu role dibaca dari tabel profiles. */
export async function superAdmin(req: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!url || !key || !token) return false;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return false;
  const { data: profil } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  return profil?.role === 'super_admin';
}
