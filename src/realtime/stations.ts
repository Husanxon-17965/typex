// Cup stations (the two stand laptops) and the cup code: every database read/write lives here.
import { get, onValue, ref, remove, serverTimestamp, set, update } from 'firebase/database';
import { requireFirebase } from '../firebase/app';
import { serverNow } from '../firebase/clock';
import { keepPresence } from '../firebase/presence';
import { makeCupCode, parseStations, type Seat, type Station } from '../cup/live';

const dbRef = (path: string) => ref(requireFirebase().db, path);

export interface CupCodeInfo {
  code: string;
  cupId: string;
  /** null when the code is not for a real cup (test duels only) */
  cupName: string | null;
  cupSize: number;
}

/** Looks a typed cup code up (read by exact key; codes cannot be listed). Null when unknown. */
export async function lookupCupCode(code: string): Promise<CupCodeInfo | null> {
  const snap = await get(dbRef(`cupCodes/${code}`));
  const v = snap.val() as { cupId?: unknown } | null;
  if (!v || typeof v.cupId !== 'string') return null;
  let cupName: string | null = null;
  let cupSize = 0;
  if (v.cupId) {
    const cup = (await get(dbRef(`cups/${v.cupId}`)).catch(() => null))?.val() as { name?: unknown; size?: unknown } | null;
    if (cup && typeof cup.name === 'string') {
      cupName = cup.name;
      cupSize = typeof cup.size === 'number' ? cup.size : 0;
    }
  }
  return { code, cupId: v.cupId, cupName, cupSize };
}

export type ClaimError = 'old-code' | 'taken';

/**
 * Takes a seat: first a claim under the code, then the station entry (the rules check the claim
 * against the current code). Rejects with 'taken' when someone else has the seat, 'old-code'
 * when the code is no longer the current one.
 */
export async function claimSeat(code: string, seat: Seat, uid: string, deviceLabel: string): Promise<void> {
  const current = (await get(dbRef(`stations/${seat}/uid`))).val() as unknown;
  if (typeof current === 'string' && current !== uid) throw new Error('taken' satisfies ClaimError);
  try {
    await set(dbRef(`cupCodes/${code}/claims/${uid}`), seat);
  } catch {
    throw new Error('old-code' satisfies ClaimError);
  }
  try {
    await set(dbRef(`stations/${seat}`), {
      uid,
      deviceLabel: deviceLabel.slice(0, 80),
      joinedAt: Math.round(serverNow()),
      online: true,
      lastSeen: serverTimestamp(),
    });
  } catch {
    const again = (await get(dbRef(`stations/${seat}/uid`)).catch(() => null))?.val() as unknown;
    throw new Error((typeof again === 'string' && again !== uid ? 'taken' : 'old-code') satisfies ClaimError);
  }
}

export function claimErrorOf(err: unknown): ClaimError | 'network' {
  const m = err instanceof Error ? err.message : '';
  return m === 'taken' || m === 'old-code' ? m : 'network';
}

/** This laptop gives its seat back. */
export async function leaveSeat(seat: Seat): Promise<void> {
  await remove(dbRef(`stations/${seat}`));
}

/** Online/offline for this laptop's seat while mounted. */
export function keepStationPresence(seat: Seat): () => void {
  return keepPresence(`stations/${seat}`);
}

export async function reportStationClock(seat: Seat, info: { ping: number; clockOffset: number; clockError: number }): Promise<void> {
  await update(dbRef(`stations/${seat}`), info);
}

export function watchStations(cb: (s: Partial<Record<Seat, Station>>) => void): () => void {
  return onValue(dbRef('stations'), (snap) => cb(parseStations(snap.val())));
}

// ---- this laptop's saved seat (auto-reconnect after a refresh) -----------------------------

const KEY = 'typex.station';

export interface SavedStation {
  code: string;
  seat: Seat;
}

export function loadSavedStation(): SavedStation | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<SavedStation> | null;
    if (v && typeof v.code === 'string' && (v.seat === 'A' || v.seat === 'B')) return { code: v.code, seat: v.seat };
  } catch {
    // ignore
  }
  return null;
}

export function saveStation(s: SavedStation | null): void {
  try {
    if (s) window.localStorage.setItem(KEY, JSON.stringify(s));
    else window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

// ---- admin -------------------------------------------------------------------------------

export interface CupConfig {
  code: string;
  cupId: string;
  testDuelAt: number | null;
}

/** Admin only: the current cup code (null = none yet). */
export function watchCupConfig(cb: (c: CupConfig | null) => void): () => void {
  return onValue(dbRef('config'), (snap) => {
    const v = snap.val() as { cup?: { code?: unknown; cupId?: unknown }; testDuelAt?: unknown } | null;
    const code = v?.cup?.code;
    if (typeof code !== 'string') {
      cb(null);
      return;
    }
    cb({
      code,
      cupId: typeof v?.cup?.cupId === 'string' ? v.cup.cupId : '',
      testDuelAt: typeof v?.testDuelAt === 'number' ? v.testDuelAt : null,
    });
  });
}

/**
 * Admin: a fresh cup code for `cupId` ('' = test duels only). The old code stops working and
 * both stations are disconnected (they must connect again with the new code).
 */
export async function newCupCode(cupId: string, oldCode: string | null): Promise<string> {
  let code = makeCupCode(Math.random);
  if (code === oldCode) code = makeCupCode(Math.random);
  const now = Math.round(serverNow());
  const updates: Record<string, unknown> = {
    [`cupCodes/${code}`]: { cupId, createdAt: now },
    'config/cup': { code, cupId, updatedAt: now },
    'stations/A': null,
    'stations/B': null,
  };
  if (oldCode && oldCode !== code) updates[`cupCodes/${oldCode}`] = null;
  await update(ref(requireFirebase().db), updates);
  return code;
}

export async function identifyStation(seat: Seat): Promise<void> {
  await set(dbRef(`stations/${seat}/identifyAt`), Math.round(serverNow()));
}

export async function removeStation(seat: Seat): Promise<void> {
  await remove(dbRef(`stations/${seat}`));
}

export async function markTestDuelPlayed(): Promise<void> {
  await set(dbRef('config/testDuelAt'), Math.round(serverNow()));
}
