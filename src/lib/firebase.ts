import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(config).every(Boolean);

/**
 * Firebase hanya dipakai untuk mengambil token Google.
 * Sesi aplikasi sepenuhnya dipegang Supabase.
 */
export async function getGoogleTokens(): Promise<{ idToken: string; accessToken?: string }> {
  const auth = getAuth(getApps().length ? getApp() : initializeApp(config));
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  await signOut(auth);

  if (!credential?.idToken) throw new Error('Google tidak mengembalikan ID token.');
  return { idToken: credential.idToken, accessToken: credential.accessToken };
}
