// The one duel on the two stand laptops (`live` in the database): pure logic, no Firebase.
import type { Difficulty, Lang } from '../content/texts';
import { compareStats, scoreFrom } from '../engine/metrics';

export type Seat = 'A' | 'B';
export const SEATS: ReadonlyArray<Seat> = ['A', 'B'];
export const otherSeat = (s: Seat): Seat => (s === 'A' ? 'B' : 'A');

export type LivePhase = 'idle' | 'ready' | 'countdown' | 'running' | 'results';
export type LiveMode = 'cup' | 'test';

export const DUEL_COUNTDOWN_MS = 3000;
/** The admin writes results as soon as both final writes are in; this long after the end at the latest. */
export const DUEL_GRACE_MS = 2500;
export const TEST_DUEL_SECONDS = 15;

export interface LiveProgress {
  race: number;
  correct: number;
  pos: number;
  keys: number;
  goodKeys: number;
  wpm: number;
  acc: number;
  finishedAt: number | null;
  /** the station's last write arrived */
  final: boolean;
}

export interface DuelSide {
  wpm: number;
  acc: number;
  score: number;
  correct: number;
  finished: boolean;
}

export interface DuelResults {
  A: DuelSide;
  B: DuelSide;
  winner: Seat | null;
  tie: boolean;
}

export interface ChampionInfo {
  name: string;
  path: Array<{ roundName: string; opponent: string | null; score: number | null; oppScore: number | null }>;
}

export interface Live {
  mode: LiveMode;
  cupId: string | null;
  matchId: string | null;
  cupName: string;
  /** players in the cup (0 for a test duel) */
  cupSize: number;
  /** "Quarter-final" (empty for a test duel) */
  roundName: string;
  matchNo: number;
  /** short round names from this round to the final, e.g. ["Quarter", "Semi", "Final"] */
  road: string[];
  /** the next opponent is drawn at random (cup in draw mode) */
  drawNext: boolean;
  names: Record<Seat, string>;
  difficulty: Difficulty;
  duration: number;
  lang: Lang;
  text: string;
  /** new value on every start/restart (the start time); progress of older runs is ignored */
  runId: number;
  phase: LivePhase;
  startAt: number;
  endAt: number;
  progress: Partial<Record<Seat, LiveProgress>>;
  results: DuelResults | null;
  /** set after the final: both laptops show the champion screen */
  champion: ChampionInfo | null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);

function parseProgress(v: unknown): LiveProgress | null {
  if (!isRecord(v)) return null;
  return {
    race: num(v.race),
    correct: num(v.correct),
    pos: num(v.pos, num(v.correct)),
    keys: num(v.keys),
    goodKeys: num(v.goodKeys),
    wpm: num(v.wpm),
    acc: num(v.acc, 100),
    finishedAt: typeof v.finishedAt === 'number' ? v.finishedAt : null,
    final: v.final === true,
  };
}

function parseSide(v: unknown): DuelSide {
  const r = isRecord(v) ? v : {};
  return { wpm: num(r.wpm), acc: num(r.acc), score: num(r.score), correct: num(r.correct), finished: r.finished === true };
}

const PHASES: ReadonlyArray<LivePhase> = ['idle', 'ready', 'countdown', 'running', 'results'];

/** Typed duel from the raw `live` value. Missing or broken → an idle duel. */
export function parseLive(raw: unknown): Live {
  const r = isRecord(raw) ? raw : {};
  const names = isRecord(r.names) ? r.names : {};
  const progress: Partial<Record<Seat, LiveProgress>> = {};
  if (isRecord(r.progress)) {
    for (const s of SEATS) {
      const p = parseProgress(r.progress[s]);
      if (p) progress[s] = p;
    }
  }
  let results: DuelResults | null = null;
  if (isRecord(r.results)) {
    const w = r.results.winner;
    results = {
      A: parseSide(r.results.A),
      B: parseSide(r.results.B),
      winner: w === 'A' || w === 'B' ? w : null,
      tie: r.results.tie === true,
    };
  }
  const phase = PHASES.find((p) => p === r.phase) ?? 'idle';
  let champion: ChampionInfo | null = null;
  if (isRecord(r.champion) && typeof r.champion.name === 'string') {
    const rawPath: unknown[] = Array.isArray(r.champion.path) ? r.champion.path : [];
    champion = {
      name: r.champion.name,
      path: rawPath.filter(isRecord).map((p) => ({
        roundName: str(p.roundName),
        opponent: typeof p.opponent === 'string' ? p.opponent : null,
        score: typeof p.score === 'number' ? p.score : null,
        oppScore: typeof p.oppScore === 'number' ? p.oppScore : null,
      })),
    };
  }
  return {
    mode: r.mode === 'cup' ? 'cup' : 'test',
    cupId: typeof r.cupId === 'string' ? r.cupId : null,
    matchId: typeof r.matchId === 'string' ? r.matchId : null,
    cupName: str(r.cupName),
    cupSize: num(r.cupSize),
    roundName: str(r.roundName),
    matchNo: num(r.matchNo),
    road: Array.isArray(r.road) ? r.road.filter((x): x is string => typeof x === 'string') : [],
    drawNext: r.drawNext === true,
    names: { A: str(names.A, 'Laptop A'), B: str(names.B, 'Laptop B') },
    difficulty: r.difficulty === 'easy' || r.difficulty === 'hard' ? r.difficulty : 'average',
    duration: num(r.duration, TEST_DUEL_SECONDS),
    lang: r.lang === 'uz' ? 'uz' : 'en',
    text: str(r.text),
    runId: num(r.runId),
    phase,
    startAt: num(r.startAt),
    endAt: num(r.endAt),
    progress,
    results,
    champion,
  };
}

/** Progress of this run only (a write from an earlier run is ignored). */
export function progressOf(live: Live, seat: Seat): LiveProgress | null {
  const p = live.progress[seat];
  return p && p.race === live.runId && live.runId > 0 ? p : null;
}

export function sideOf(p: LiveProgress | null): DuelSide {
  if (!p) return { wpm: 0, acc: 0, score: 0, correct: 0, finished: false };
  return {
    wpm: Math.round(p.wpm * 10) / 10,
    acc: Math.round(p.acc * 10) / 10,
    score: scoreFrom(p.wpm, p.acc),
    correct: p.correct,
    finished: p.finishedAt !== null,
  };
}

/** Over: both stations sent their final write, or the time plus grace ran out (one dropped out). */
export function duelIsOver(live: Live, now: number): boolean {
  if (live.phase !== 'countdown' && live.phase !== 'running') return false;
  if (now >= live.endAt + DUEL_GRACE_MS) return true;
  return (
    now >= live.startAt &&
    SEATS.every((s) => {
      const p = progressOf(live, s);
      return !!p && (p.final || p.finishedAt !== null);
    })
  );
}

/** Winner = higher score; tie-break accuracy, then wpm; still equal = tie (cup: rematch). */
export function duelResults(live: Live): DuelResults {
  const A = sideOf(progressOf(live, 'A'));
  const B = sideOf(progressOf(live, 'B'));
  const c = compareStats(A, B);
  return { A, B, winner: c > 0 ? 'A' : c < 0 ? 'B' : null, tie: c === 0 };
}

/** Live score lead of `seat` over the other one (negative = behind). */
export function scoreLead(live: Live, seat: Seat): number {
  return sideOf(progressOf(live, seat)).score - sideOf(progressOf(live, otherSeat(seat))).score;
}

/** "QUARTER-FINAL · MATCH 3", or "TEST DUEL". */
export function duelLabel(live: Live): string {
  if (live.mode === 'test' || !live.roundName) return 'TEST DUEL';
  return `${live.roundName.toUpperCase()}${live.matchNo > 0 ? ` · MATCH ${live.matchNo}` : ''}`;
}

/** "semi-final" after the round in the road, or null when this was the final. */
export function nextRoundName(live: Live): string | null {
  const next = live.road[1];
  if (!next) return null;
  return next.toLowerCase() === 'final' ? 'final' : `${next.toLowerCase()}-final`;
}

// ---- cup code ------------------------------------------------------------------------------

/** "DX-4821": DX + 4 digits. */
export function makeCupCode(rng: () => number): string {
  let digits = '';
  for (let i = 0; i < 4; i++) digits += String(Math.floor(rng() * 10));
  return `DX-${digits}`;
}

/** What someone typed → "DX-4821" form (upper case, spaces gone, dash added). */
export function normalizeCupCode(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^([A-Z]{2})(\d{0,4})$/.exec(s);
  if (m && (m[2] ?? '').length > 0) return `${m[1]}-${m[2]}`;
  return s.slice(0, 12);
}

export function isCupCode(s: string): boolean {
  return /^[A-Z]{2}-\d{4}$/.test(s);
}

// ---- stations ------------------------------------------------------------------------------

export interface Station {
  seat: Seat;
  uid: string;
  deviceLabel: string;
  joinedAt: number;
  online: boolean;
  lastSeen: number;
  ping: number | null;
  clockOffset: number | null;
  clockError: number | null;
  identifyAt: number;
}

export function parseStations(raw: unknown): Partial<Record<Seat, Station>> {
  const out: Partial<Record<Seat, Station>> = {};
  if (!isRecord(raw)) return out;
  for (const seat of SEATS) {
    const s = raw[seat];
    if (!isRecord(s) || typeof s.uid !== 'string') continue;
    out[seat] = {
      seat,
      uid: s.uid,
      deviceLabel: str(s.deviceLabel, 'Unknown device'),
      joinedAt: num(s.joinedAt),
      online: s.online === true,
      lastSeen: num(s.lastSeen),
      ping: typeof s.ping === 'number' ? s.ping : null,
      clockOffset: typeof s.clockOffset === 'number' ? s.clockOffset : null,
      clockError: typeof s.clockError === 'number' ? s.clockError : null,
      identifyAt: num(s.identifyAt),
    };
  }
  return out;
}

/** Clock error small enough for a fair start (PLAN: both start within 50 ms). */
export const CLOCK_OK_MS = 25;

export function clockOk(s: Station | undefined): boolean {
  return !!s && s.online && s.clockError !== null && s.clockError <= CLOCK_OK_MS;
}

export const IDENTIFY_MS = 3000;

/** The station flashes its letter for 3 s after the admin presses Identify. */
export function isIdentifying(s: Station | undefined, now: number): boolean {
  return !!s && s.identifyAt > 0 && now >= s.identifyAt - 1000 && now < s.identifyAt + IDENTIFY_MS;
}
