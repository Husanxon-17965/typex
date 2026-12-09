// Anonymous auth for players, email/password for the admin.
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { requireFirebase } from './app';

/** Resolves with the signed-in user, signing in anonymously if nobody is signed in yet. */
export async function ensureSignedIn(): Promise<User> {
  const { auth } = requireFirebase();
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { auth } = requireFirebase();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(requireFirebase().auth);
}

/** Calls back with the current user (or null) now and on every change. Returns unsubscribe. */
export function watchUser(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(requireFirebase().auth, cb);
}

/** Readable message for a Firebase auth error code (FirebaseError.code). */
export function authErrorMessage(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Wrong email or password.';
    case 'auth/invalid-email':
      return 'That email address does not look right.';
    case 'auth/missing-password':
      return 'Type the password.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a minute and try again.';
    case 'auth/network-request-failed':
      return 'No connection. Check the internet and try again.';
    case 'auth/user-disabled':
      return 'This account is disabled.';
    case 'not-admin':
      return 'This account is not an admin.';
    default:
      return 'Could not sign in. Try again.';
  }
}

export function errorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') return err.code;
  return 'unknown';
}
