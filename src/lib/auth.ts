import { getGoogleTokens } from './firebase';
import { getSupabaseBrowserClient } from './supabase';

const POPUP_MESSAGES: Record<string, string> = {
  'auth/popup-blocked': 'Popup diblokir browser. Izinkan popup lalu coba lagi.',
  'auth/unauthorized-domain': 'Domain ini belum ditambahkan di Authorized domains Firebase.',
  'auth/operation-not-allowed': 'Provider Google belum diaktifkan di Firebase.',
};

/** Mengembalikan false kalau user menutup popup. */
export async function signInWithGoogle(): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');

  let tokens: Awaited<ReturnType<typeof getGoogleTokens>>;
  try {
    tokens = await getGoogleTokens();
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return false;
    }
    throw new Error(POPUP_MESSAGES[code] ?? (e instanceof Error ? e.message : 'Login Google gagal.'));
  }

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: tokens.idToken,
    access_token: tokens.accessToken,
  });
  if (error) throw error;
  return true;
}

export async function signOutUser(): Promise<void> {
  // cabut push biar akun berikutnya di HP ini tidak menerima notifikasi akun lama
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await (await reg?.pushManager.getSubscription())?.unsubscribe();
  } catch {}
  await getSupabaseBrowserClient()?.auth.signOut();
}
