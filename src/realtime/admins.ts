import { get, ref, set } from 'firebase/database';
import { requireFirebase } from '../firebase/app';
import type { Theme } from './theme';

/** True when `admins/{uid}` is set to true (done by hand in the Firebase console). */
export async function isAdmin(uid: string): Promise<boolean> {
  const snap = await get(ref(requireFirebase().db, `admins/${uid}`));
  return snap.val() === true;
}

/** Sets the site's colour theme for everyone (admins only: the rules refuse everyone else). */
export async function saveTheme(theme: Theme): Promise<void> {
  await set(ref(requireFirebase().db, 'theme'), theme);
}
