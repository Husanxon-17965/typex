// Who is online: the admin (stations show "Admin offline · waiting") and players on online screens.
import { onValue, ref } from 'firebase/database';
import { requireFirebase } from '../firebase/app';
import { keepPresence } from '../firebase/presence';

export interface OnlinePlayer {
  uid: string;
  name: string;
  lastSeen: number;
}

export function startAdminPresence(): () => void {
  return keepPresence('presence/admin');
}

export function startPlayerPresence(uid: string, name: string): () => void {
  return keepPresence(`presence/players/${uid}`, { name: name.slice(0, 24) });
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Online players from the raw `presence/players` value, oldest first. Bad entries are skipped. */
export function parseOnlinePlayers(raw: unknown): OnlinePlayer[] {
  if (!isRecord(raw)) return [];
  const out: OnlinePlayer[] = [];
  for (const [uid, entry] of Object.entries(raw)) {
    if (!isRecord(entry) || entry.online !== true) continue;
    const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : 'Player';
    const lastSeen = typeof entry.lastSeen === 'number' ? entry.lastSeen : 0;
    out.push({ uid, name, lastSeen });
  }
  return out.sort((a, b) => a.lastSeen - b.lastSeen || a.uid.localeCompare(b.uid));
}

export function watchOnlinePlayers(cb: (players: OnlinePlayer[]) => void): () => void {
  return onValue(ref(requireFirebase().db, 'presence/players'), (snap) => cb(parseOnlinePlayers(snap.val())));
}

export function watchAdminOnline(cb: (online: boolean) => void): () => void {
  return onValue(ref(requireFirebase().db, 'presence/admin/online'), (snap) => cb(snap.val() === true));
}
