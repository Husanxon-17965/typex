// Friend-match rooms: pure logic (no Firebase). The database shape is in database.rules.json;
// src/realtime/rooms.ts reads/writes it and uses these helpers.
import type { Difficulty, Lang } from '../content/texts';
import { compareStats, scoreFrom } from '../engine/metrics';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;
export const MAX_PLAYERS = 4;
export const ROOM_TTL_MS = 60 * 60 * 1000;
export const COUNTDOWN_MS = 3000;
/** Auto-start this long after everyone is ready. */
export const AUTO_START_MS = 3000;
/** The host writes results as soon as every racer's final write is in; this long after the end at the latest. */
export const RESULTS_GRACE_MS = 2500;
export const FRIEND_DURATIONS = [15, 30, 60, 120] as const;
export type FriendDuration = (typeof FRIEND_DURATIONS)[number];

export type RoomPhase = 'lobby' | 'countdown' | 'running' | 'results';
export type SeatTone = 'cyan' | 'purple' | 'teal' | 'ice';
/** Seat colours: cyan / purple / teal / ice (PLAN §10). */
export const SEAT_TONES: ReadonlyArray<SeatTone> = ['cyan', 'purple', 'teal', 'ice'];

export interface RoomSettings {
  difficulty: Difficulty;
  duration: number;
  lang: Lang;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = { difficulty: 'average', duration: 30, lang: 'en' };

export interface RoomPlayer {
  uid: string;
  name: string;
  seat: number;
  ready: boolean;
  online: boolean;
  joinedAt: number;
  wantsRematch: boolean;
}

export interface RoomProgress {
  uid: string;
  race: number;
  /** characters right now */
  correct: number;
  /** cursor position (right or wrong) */
  pos: number;
  keys: number;
  goodKeys: number;
  wpm: number;
  acc: number;
  finishedAt: number | null;
  /** the racer's last write arrived */
  final: boolean;
}

export interface RoomResult {
  uid: string;
  name: string;
  seat: number;
  wpm: number;
  acc: number;
  score: number;
  /** 1-based; equal results share a place */
  place: number;
}

export interface Room {
  code: string;
  createdAt: number;
  hostUid: string;
  settings: RoomSettings;
  phase: RoomPhase;
  raceNo: number;
  text: string;
  startAt: number;
  endAt: number;
  series: Record<string, number>;
  /** sorted by seat */
  players: RoomPlayer[];
  progress: RoomProgress[];
  /** results of the last finished race (raceNo), or empty */
  results: RoomResult[];
  /** best wpm per uid over all races in this room */
  bestWpm: Record<string, number>;
}

// ---- codes ---------------------------------------------------------------------------------

export function makeRoomCode(rng: () => number): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)] ?? 'A';
  }
  return code;
}

export function isRoomCode(s: string): boolean {
  return s.length === ROOM_CODE_LENGTH && [...s].every((c) => ROOM_CODE_ALPHABET.includes(c));
}

/**
 * A room code from what someone typed or pasted: "k7p2", "K7P2", or a full invite link
 * (…/#/room/K7P2). Returns null when there is no valid code in it.
 */
export function parseRoomInput(raw: string): string | null {
  const s = raw.trim();
  const fromLink = /room\/([A-Za-z0-9]{4})(?![A-Za-z0-9])/.exec(s);
  const candidate = (fromLink?.[1] ?? s).toUpperCase();
  return isRoomCode(candidate) ? candidate : null;
}

/** Keeps only characters a code can have (for the 4 boxes), upper case. */
export function cleanCodeChars(raw: string): string {
  return [...raw.toUpperCase()].filter((c) => ROOM_CODE_ALPHABET.includes(c)).join('');
}

/** roomIndex key: 13-digit createdAt + "_" + code (sorts by time as a string). */
export function roomIndexKey(createdAt: number, code: string): string {
  return `${String(Math.floor(createdAt)).padStart(13, '0')}_${code}`;
}

export function inviteLink(base: string, code: string): string {
  return `${base}#/room/${code}`;
}

export function telegramShareUrl(link: string, text: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
}

// ---- parsing ---------------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const bool = (v: unknown): boolean => v === true;

function parseSettings(v: unknown): RoomSettings {
  if (!isRecord(v)) return DEFAULT_ROOM_SETTINGS;
  const difficulty = v.difficulty === 'easy' || v.difficulty === 'hard' ? v.difficulty : 'average';
  const lang = v.lang === 'uz' ? 'uz' : 'en';
  return { difficulty, duration: num(v.duration, 30), lang };
}

function parsePhase(v: unknown): RoomPhase {
  return v === 'countdown' || v === 'running' || v === 'results' ? v : 'lobby';
}

function parseResults(v: unknown): RoomResult[] {
  const list = Array.isArray(v) ? v : isRecord(v) ? Object.values(v) : [];
  const out: RoomResult[] = [];
  for (const r of list) {
    if (!isRecord(r) || typeof r.uid !== 'string') continue;
    out.push({
      uid: r.uid,
      name: str(r.name, 'Player'),
      seat: num(r.seat),
      wpm: num(r.wpm),
      acc: num(r.acc),
      score: num(r.score),
      place: num(r.place, 1),
    });
  }
  return out.sort((a, b) => a.place - b.place || a.seat - b.seat);
}

/** Typed room from the raw `rooms/{code}` value; null when it does not exist or is broken. */
export function parseRoom(code: string, raw: unknown): Room | null {
  if (!isRecord(raw) || typeof raw.hostUid !== 'string') return null;
  const players: RoomPlayer[] = [];
  if (isRecord(raw.players)) {
    for (const [uid, p] of Object.entries(raw.players)) {
      if (!isRecord(p) || typeof p.name !== 'string') continue;
      players.push({
        uid,
        name: p.name,
        seat: num(p.seat),
        ready: bool(p.ready),
        online: p.online !== false,
        joinedAt: num(p.joinedAt),
        wantsRematch: bool(p.wantsRematch),
      });
    }
  }
  players.sort((a, b) => a.seat - b.seat);

  const progress: RoomProgress[] = [];
  if (isRecord(raw.progress)) {
    for (const [uid, p] of Object.entries(raw.progress)) {
      if (!isRecord(p)) continue;
      progress.push({
        uid,
        race: num(p.race),
        correct: num(p.correct),
        pos: num(p.pos, num(p.correct)),
        keys: num(p.keys),
        goodKeys: num(p.goodKeys),
        wpm: num(p.wpm),
        acc: num(p.acc, 100),
        finishedAt: typeof p.finishedAt === 'number' ? p.finishedAt : null,
        final: p.final === true,
      });
    }
  }

  const raceNo = num(raw.raceNo);
  const bestWpm: Record<string, number> = {};
  let results: RoomResult[] = [];
  if (isRecord(raw.results) || Array.isArray(raw.results)) {
    for (const [key, list] of Object.entries(raw.results as Record<string, unknown>)) {
      const parsed = parseResults(list);
      for (const r of parsed) bestWpm[r.uid] = Math.max(bestWpm[r.uid] ?? 0, r.wpm);
      if (Number(key) === raceNo) results = parsed;
    }
  }

  const series: Record<string, number> = {};
  if (isRecord(raw.series)) for (const [uid, w] of Object.entries(raw.series)) series[uid] = num(w);

  return {
    code,
    createdAt: num(raw.createdAt),
    hostUid: raw.hostUid,
    settings: parseSettings(raw.settings),
    phase: parsePhase(raw.phase),
    raceNo,
    text: str(raw.text),
    startAt: num(raw.startAt),
    endAt: num(raw.endAt),
    series,
    players,
    progress,
    results,
    bestWpm,
  };
}

// ---- seats, host, ready --------------------------------------------------------------------

export function playerOf(room: Room, uid: string): RoomPlayer | undefined {
  return room.players.find((p) => p.uid === uid);
}

export function seatTone(seat: number): SeatTone {
  return SEAT_TONES[seat] ?? 'cyan';
}

/** Free seats, lowest first. */
export function freeSeats(room: Room): number[] {
  const taken = new Set(room.players.map((p) => p.seat));
  const out: number[] = [];
  for (let s = 0; s < MAX_PLAYERS; s++) if (!taken.has(s)) out.push(s);
  return out;
}

export function isFull(room: Room): boolean {
  return freeSeats(room).length === 0;
}

/**
 * Who should take over as host, or null when the host is fine: when the host is offline or gone,
 * the online player who joined first.
 */
export function nextHost(room: Room): string | null {
  const host = playerOf(room, room.hostUid);
  if (host?.online) return null;
  const candidates = room.players.filter((p) => p.online && p.uid !== room.hostUid);
  candidates.sort((a, b) => a.joinedAt - b.joinedAt || a.seat - b.seat);
  return candidates[0]?.uid ?? null;
}

export function onlinePlayers(room: Room): RoomPlayer[] {
  return room.players.filter((p) => p.online);
}

export interface ReadyState {
  ready: number;
  total: number;
  /** every online player is ready and there are at least two */
  all: boolean;
}

export function readyState(room: Room): ReadyState {
  const online = onlinePlayers(room);
  const ready = online.filter((p) => p.ready).length;
  return { ready, total: online.length, all: online.length >= 2 && ready === online.length };
}

export function rematchState(room: Room): ReadyState {
  const online = onlinePlayers(room);
  const ready = online.filter((p) => p.wantsRematch).length;
  return { ready, total: online.length, all: online.length >= 1 && ready === online.length };
}

/** Minutes until the room closes (rounded up, ≥ 0). */
export function minutesLeft(room: Room, now: number): number {
  return Math.max(0, Math.ceil((room.createdAt + ROOM_TTL_MS - now) / 60000));
}

export function isExpired(room: Room, now: number): boolean {
  return now >= room.createdAt + ROOM_TTL_MS;
}

// ---- race ------------------------------------------------------------------------------------

/** Progress entries of the current race (players who were in the room when it started). */
export function racers(room: Room): RoomProgress[] {
  return room.progress.filter((p) => p.race === room.raceNo && room.raceNo > 0);
}

/**
 * Race over: every racer sent their final write (finished the text, or time up), or the time plus
 * grace ran out (someone dropped out and will never send it).
 */
export function raceIsOver(room: Room, now: number): boolean {
  if (room.phase !== 'countdown' && room.phase !== 'running') return false;
  if (now >= room.endAt + RESULTS_GRACE_MS) return true;
  const list = racers(room);
  return now >= room.startAt && list.length > 0 && list.every((p) => p.final || p.finishedAt !== null);
}

/** Live order during the race: most right characters first, then fewer wrong ones. */
export function liveOrder(list: ReadonlyArray<RoomProgress>): RoomProgress[] {
  return [...list].sort((a, b) => b.correct - a.correct || b.acc - a.acc || a.uid.localeCompare(b.uid));
}

/**
 * Final ranking from the last progress of each racer (the final write carries the exact stats).
 * Winner = highest score; tie-break accuracy, then wpm; still equal = same place.
 */
export function computeResults(room: Room): RoomResult[] {
  const rows = racers(room).map((p) => {
    const player = playerOf(room, p.uid);
    return {
      uid: p.uid,
      name: player?.name ?? 'Player',
      seat: player?.seat ?? 0,
      wpm: Math.round(p.wpm * 10) / 10,
      acc: Math.round(p.acc * 10) / 10,
      score: scoreFrom(p.wpm, p.acc),
    };
  });
  rows.sort((a, b) => compareStats(b, a) || a.seat - b.seat);
  const out: RoomResult[] = [];
  rows.forEach((r, i) => {
    const prev = out[i - 1];
    const place = prev && compareStats(prev, r) === 0 ? prev.place : i + 1;
    out.push({ ...r, place });
  });
  return out;
}

/** Series after a race: every first place gets a win (a shared first place gives both a win). */
export function seriesAfter(series: Readonly<Record<string, number>>, results: ReadonlyArray<RoomResult>): Record<string, number> {
  const next = { ...series };
  if (results.length < 2) return next; // racing alone is no win
  for (const r of results) if (r.place === 1) next[r.uid] = (next[r.uid] ?? 0) + 1;
  return next;
}

/** Series wins of the players in the room, most wins first ("Husan 3 · Bekzod 1 · Laylo 0"). */
export function seriesEntries(room: Room): Array<{ uid: string; name: string; seat: number; wins: number }> {
  return room.players
    .map((p) => ({ uid: p.uid, name: p.name, seat: p.seat, wins: room.series[p.uid] ?? 0 }))
    .sort((a, b) => b.wins - a.wins || a.seat - b.seat);
}

export function placeLabel(place: number): string {
  return ['1ST', '2ND', '3RD', '4TH'][place - 1] ?? `${place}TH`;
}

/** "joined just now" / "joined 3 min ago". */
export function joinedAgo(joinedAt: number, now: number): string {
  const min = Math.floor((now - joinedAt) / 60000);
  return min < 1 ? 'joined just now' : `joined ${min} min ago`;
}

/** Bar length for the race lanes: full bar = 120 WPM for the whole race (texts are longer). */
export function laneFill(correct: number, durationSec: number, textLength: number): number {
  const full = Math.min(textLength, durationSec * 10);
  return full > 0 ? Math.min(1, correct / full) : 0;
}
