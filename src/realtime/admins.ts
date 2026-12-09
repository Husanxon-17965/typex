import { get, ref } from 'firebase/database';
import { requireFirebase } from '../firebase/app';

/** True when `admins/{uid}` is set to true (done by hand in the Firebase console). */
export async function isAdmin(uid: string): Promise<boolean> {
  const snap = await get(ref(requireFirebase().db, `admins/${uid}`));
  return snap.val() === true;
}
