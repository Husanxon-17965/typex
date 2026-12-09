// Friend-match rooms: every database read/write for rooms lives here. Shapes: database.rules.json
// and src/rooms/room.ts.
import {
  endAt,
  get,
  onValue,
  orderByKey,
  query,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from 'firebase/database';
import { generateText } from '../content/generator';
import { randomSeed } from '../content/rng';
import { requireFirebase } from '../firebase/app';
import { serverNow } from '../firebase/clock';
import { keepPresence } from '../firebase/presence';
import {
  COUNTDOWN_MS,
  ROOM_TTL_MS,
  freeSeats,
  makeRoomCode,
  parseRoom,
  playerOf,
  roomIndexKey,
  seatTone,
  seriesAfter,
  type Room,
  type RoomResult,
  type RoomSettings,
} from '../rooms/room';

const roomRef = (code: string, path = '') => ref(requireFirebase().db, `rooms/${code}${path ? `/${path}` : ''}`);

function newPlayer(name: string, seat: number, joinedAt: number) {
  return { name: name.slice(0, 24), seat, color: seatTone(seat), ready: false, online: true, joinedAt, wantsRematch: false };
}

/**
 * Creates a room with a fresh code (a transaction, so two rooms never share a code) and the
 * creator in seat 1. Returns the code.
 */
export async function createRoom(uid: string, name: string, settings: RoomSettings): Promise<string> {
  const { db } = requireFirebase();
  const createdAt = Math.round(serverNow());
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = makeRoomCode(Math.random);
    const data = {
      createdAt,
      hostUid: uid,
      settings,
      phase: 'lobby',
      raceNo: 0,
      seats: { s0: uid },
      players: { [uid]: newPlayer(name, 0, createdAt) },
    };
    const res = await runTransaction(ref(db, `rooms/${code}`), (current: unknown) => (current === null ? data : undefined), {
      applyLocally: false,
    });
    if (!res.committed) continue;
    await set(ref(db, `roomIndex/${roomIndexKey(createdAt, code)}`), code).catch(() => undefined);
    return code;
  }
  throw new Error('Could not find a free room code');
}

/**
 * Deletes rooms older than an hour (there is no server to do it). Best effort: errors are ignored.
 * The extra minute keeps the query inside what the rules allow when this clock runs a bit ahead.
 */
export async function cleanupOldRooms(): Promise<void> {
  const { db } = requireFirebase();
  try {
    const cutoff = String(Math.floor(serverNow() - ROOM_TTL_MS - 60_000));
    const snap = await get(query(ref(db, 'roomIndex'), orderByKey(), endAt(cutoff)));
    const entries = Object.entries((snap.val() ?? {}) as Record<string, unknown>);
    await Promise.allSettled(
      entries.map(async ([key, code]) => {
        if (typeof code === 'string') await remove(ref(db, `rooms/${code}`)).catch(() => undefined);
        await remove(ref(db, `roomIndex/${key}`));
      }),
    );
  } catch {
    // not allowed or offline: try again next time
  }
}

/** Calls back with the room (null = no such room) on every change. */
export function watchRoom(code: string, cb: (room: Room | null) => void, onError: () => void): () => void {
  return onValue(
    roomRef(code),
    (snap) => cb(parseRoom(code, snap.val())),
    () => onError(),
  );
}

/** Takes the first free seat (tries the next one if someone else was faster). False when full. */
export async function joinRoom(room: Room, uid: string, name: string): Promise<boolean> {
  for (const seat of freeSeats(room)) {
    try {
      await update(roomRef(room.code), {
        [`seats/s${seat}`]: uid,
        [`players/${uid}`]: newPlayer(name, seat, Math.round(serverNow())),
      });
      return true;
    } catch {
      // seat taken in the meantime: next one
    }
  }
  return false;
}

/** Leaves the room. A leaving host first hands the room to the player who joined first. */
export async function leaveRoom(room: Room, uid: string): Promise<void> {
  const me = playerOf(room, uid);
  if (!me) return;
  if (room.hostUid === uid) {
    const others = room.players
      .filter((p) => p.uid !== uid)
      .sort((a, b) => Number(b.online) - Number(a.online) || a.joinedAt - b.joinedAt);
    const heir = others[0];
    if (heir) await set(roomRef(room.code, 'hostUid'), heir.uid).catch(() => undefined);
  }
  await update(roomRef(room.code), { [`players/${uid}`]: null, [`seats/s${me.seat}`]: null });
}

/** Host only: remove a player (e.g. one who went offline and holds a seat). */
export async function removePlayer(room: Room, uid: string): Promise<void> {
  const p = playerOf(room, uid);
  if (!p) return;
  await update(roomRef(room.code), { [`players/${uid}`]: null, [`seats/s${p.seat}`]: null });
}

/** Marks this player online in the room while it runs; returns stop. Start it only after joining. */
export function keepRoomPresence(code: string, uid: string): () => void {
  return keepPresence(`rooms/${code}/players/${uid}`);
}

export async function setPlayerFlags(code: string, uid: string, flags: { ready?: boolean; wantsRematch?: boolean }): Promise<void> {
  await update(roomRef(code, `players/${uid}`), flags);
}

export async function claimHost(code: string, uid: string): Promise<void> {
  await set(roomRef(code, 'hostUid'), uid);
}

export async function saveSettings(code: string, settings: RoomSettings): Promise<void> {
  await set(roomRef(code, 'settings'), settings);
}

/** Host: new text, 3-2-1 countdown from the server clock, progress cleared. */
export async function startRace(room: Room): Promise<void> {
  const seed = randomSeed();
  const { difficulty, duration, lang } = room.settings;
  const text = generateText({ lang, difficulty, durationSec: duration, seed });
  const startAt = Math.round(serverNow()) + COUNTDOWN_MS;
  await update(roomRef(room.code), {
    phase: 'countdown',
    raceNo: room.raceNo + 1,
    seed,
    text,
    startAt,
    endAt: startAt + duration * 1000,
    progress: null,
  });
}

export async function setPhase(code: string, phase: Room['phase']): Promise<void> {
  await set(roomRef(code, 'phase'), phase);
}

export interface ProgressWrite {
  race: number;
  correct: number;
  pos: number;
  keys: number;
  goodKeys: number;
  wpm: number;
  acc: number;
  finishedAt?: number;
  final?: boolean;
}

export async function writeProgress(code: string, uid: string, p: ProgressWrite): Promise<void> {
  await set(roomRef(code, `progress/${uid}`), p);
}

/** Host: results of the race, series update, phase → results. */
export async function publishResults(room: Room, results: ReadonlyArray<RoomResult>): Promise<void> {
  await update(roomRef(room.code), {
    phase: 'results',
    [`results/${room.raceNo}`]: results,
    series: seriesAfter(room.series, results),
  });
}
