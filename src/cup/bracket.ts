// Cup bracket: pure logic (PLAN §9). The admin client loads the cup, applies these functions and
// saves the result (src/realtime/cups.ts). Nothing here touches Firebase.
import type { Difficulty, Lang } from '../content/texts';
import { shuffled } from '../content/rng';

export type CupSize = 4 | 8 | 16;
export const CUP_SIZES: ReadonlyArray<CupSize> = [4, 8, 16];
export type Pairing = 'draw' | 'fast';
export const CUP_DURATIONS = [30, 60, 90] as const;

/** empty: slot not filled · queued: names in, waiting · live: on the laptops · done · bye: free pass · removed: unused slot */
export type MatchStatus = 'empty' | 'queued' | 'live' | 'done' | 'bye' | 'removed';
export type Side = 'a' | 'b';

export interface MatchStats {
  wpm: number;
  acc: number;
}

export interface Match {
  id: string;
  /** 1 = first round */
  round: number;
  /** 0-based position in the round */
  slot: number;
  a: string | null;
  b: string | null;
  status: MatchStatus;
  winner: Side | null;
  scoreA: number | null;
  scoreB: number | null;
  statsA: MatchStats | null;
  statsB: MatchStats | null;
  finishedAt: number | null;
}

export interface Cup {
  id: string;
  name: string;
  size: CupSize;
  difficulty: Difficulty;
  duration: number;
  lang: Lang;
  pairing: Pairing;
  status: 'open' | 'done';
  createdAt: number;
  champion: string | null;
  /** round 1 closed early: its empty slots are removed */
  round1Closed: boolean;
  /** rounds (≥ 2) whose pairs were drawn */
  drawn: number[];
  matches: Record<string, Match>;
}

export interface CupOptions {
  id: string;
  name: string;
  size: CupSize;
  difficulty: Difficulty;
  duration: number;
  lang: Lang;
  pairing: Pairing;
  createdAt: number;
}

// ---- names -----------------------------------------------------------------------------------

export function roundCount(size: CupSize): number {
  return Math.round(Math.log2(size));
}

function playersIn(size: CupSize, round: number): number {
  return size / 2 ** (round - 1);
}

const NAME: Record<number, [string, string, string, string]> = {
  // players in the round → [name, plural, short, abbreviation]
  2: ['Final', 'Final', 'Final', 'F'],
  4: ['Semi-final', 'Semi-finals', 'Semi', 'SF'],
  8: ['Quarter-final', 'Quarter-finals', 'Quarter', 'QF'],
  16: ['Round of 16', 'Round of 16', 'R16', 'R16'],
};

/** "Quarter-final" */
export function roundName(size: CupSize, round: number): string {
  return NAME[playersIn(size, round)]?.[0] ?? `Round ${round}`;
}
/** "Quarter-finals" (column headings) */
export function roundTitle(size: CupSize, round: number): string {
  return NAME[playersIn(size, round)]?.[1] ?? `Round ${round}`;
}
/** "Quarter" (road to the cup) */
export function roundShort(size: CupSize, round: number): string {
  return NAME[playersIn(size, round)]?.[2] ?? `R${round}`;
}
/** "QF 3" */
export function matchShort(size: CupSize, m: Pick<Match, 'round' | 'slot'>): string {
  const abbr = NAME[playersIn(size, m.round)]?.[3] ?? `R${m.round}`;
  return abbr === 'F' ? 'Final' : `${abbr} ${m.slot + 1}`;
}
/** "Quarter-final 3" */
export function matchLabel(size: CupSize, m: Pick<Match, 'round' | 'slot'>): string {
  return roundCount(size) === m.round ? 'Final' : `${roundName(size, m.round)} ${m.slot + 1}`;
}
/** Short round names from `round` to the final: ["Quarter", "Semi", "Final"]. */
export function roadFrom(size: CupSize, round: number): string[] {
  const out: string[] = [];
  for (let r = round; r <= roundCount(size); r++) out.push(roundShort(size, r));
  return out;
}

export function cleanPlayerName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 24);
}

// ---- create + read ---------------------------------------------------------------------------

function emptyMatch(round: number, slot: number): Match {
  return {
    id: `r${round}m${slot + 1}`,
    round,
    slot,
    a: null,
    b: null,
    status: 'empty',
    winner: null,
    scoreA: null,
    scoreB: null,
    statsA: null,
    statsB: null,
    finishedAt: null,
  };
}

/** All rounds with empty slots: round 1 has size/2 duels. */
export function createCup(o: CupOptions): Cup {
  const matches: Record<string, Match> = {};
  for (let r = 1; r <= roundCount(o.size); r++) {
    for (let s = 0; s < o.size / 2 ** r; s++) {
      const m = emptyMatch(r, s);
      matches[m.id] = m;
    }
  }
  return { ...o, status: 'open', champion: null, round1Closed: false, drawn: [], matches };
}

/** Matches of a round by slot, without removed ones (pass all = true to keep them). */
export function roundMatches(cup: Cup, round: number, all = false): Match[] {
  return Object.values(cup.matches)
    .filter((m) => m.round === round && (all || m.status !== 'removed'))
    .sort((a, b) => a.slot - b.slot);
}

export function winnerName(m: Match): string | null {
  if (m.status === 'bye') return m.a;
  if (m.status !== 'done' || !m.winner) return null;
  return m.winner === 'a' ? m.a : m.b;
}

export function loserName(m: Match): string | null {
  if (m.status !== 'done' || !m.winner) return null;
  return m.winner === 'a' ? m.b : m.a;
}

/** Winners of a round, in slot order. */
export function winnersOf(cup: Cup, round: number): string[] {
  return roundMatches(cup, round)
    .map(winnerName)
    .filter((n): n is string => n !== null);
}

function placedIn(cup: Cup, round: number): Set<string> {
  const s = new Set<string>();
  for (const m of roundMatches(cup, round)) {
    if (m.a) s.add(m.a);
    if (m.b) s.add(m.b);
  }
  return s;
}

/** Every duel of the round is decided (round 1: also no empty slot left). */
export function roundComplete(cup: Cup, round: number): boolean {
  const ms = roundMatches(cup, round);
  if (ms.length === 0) return false;
  return ms.every((m) => m.status === 'done' || m.status === 'bye');
}

export function nextFreeSlot(cup: Cup): Match | null {
  if (cup.round1Closed || cup.status === 'done') return null;
  return roundMatches(cup, 1).find((m) => m.status === 'empty') ?? null;
}

/** First queued duel (lowest round, then slot): "Up next". */
export function nextQueued(cup: Cup): Match | null {
  return (
    Object.values(cup.matches)
      .filter((m) => m.status === 'queued')
      .sort((a, b) => a.round - b.round || a.slot - b.slot)[0] ?? null
  );
}

export function liveMatch(cup: Cup): Match | null {
  return Object.values(cup.matches).find((m) => m.status === 'live') ?? null;
}

/** The round being played now: the first round that is not complete. */
export function currentRound(cup: Cup): number {
  for (let r = 1; r <= roundCount(cup.size); r++) if (!roundComplete(cup, r)) return r;
  return roundCount(cup.size);
}

/** "Quarter-finals · 2 of 4 played" */
export function roundProgress(cup: Cup): { round: number; played: number; total: number } {
  const round = currentRound(cup);
  const ms = roundMatches(cup, round);
  return { round, played: ms.filter((m) => m.status === 'done' || m.status === 'bye').length, total: ms.length };
}

// ---- changes ---------------------------------------------------------------------------------

function clone(cup: Cup): Cup {
  const matches: Record<string, Match> = {};
  for (const [k, m] of Object.entries(cup.matches)) matches[k] = { ...m };
  return { ...cup, drawn: [...cup.drawn], matches };
}

export type AddError = 'names' | 'same' | 'full' | 'taken';

/** All names already in the cup (case-insensitive), for duplicate checks. */
function namesInCup(cup: Cup): Set<string> {
  const s = new Set<string>();
  for (const m of roundMatches(cup, 1)) {
    if (m.a) s.add(m.a.toLowerCase());
    if (m.b) s.add(m.b.toLowerCase());
  }
  return s;
}

/** Add as you go: the pair takes the first empty round-1 slot (status queued). */
export function addDuel(cup: Cup, rawA: string, rawB: string): { cup: Cup; match: Match } | { error: AddError } {
  const a = cleanPlayerName(rawA);
  const b = cleanPlayerName(rawB);
  if (!a || !b) return { error: 'names' };
  if (a.toLowerCase() === b.toLowerCase()) return { error: 'same' };
  const taken = namesInCup(cup);
  if (taken.has(a.toLowerCase()) || taken.has(b.toLowerCase())) return { error: 'taken' };
  const slot = nextFreeSlot(cup);
  if (!slot) return { error: 'full' };
  const next = clone(cup);
  const m = next.matches[slot.id];
  if (!m) return { error: 'full' };
  m.a = a;
  m.b = b;
  m.status = 'queued';
  return { cup: next, match: m };
}

/** Names can be edited while the duel is queued. */
export function editDuel(cup: Cup, id: string, rawA: string, rawB: string): Cup | { error: AddError } {
  const m0 = cup.matches[id];
  if (!m0 || m0.status !== 'queued' || m0.round !== 1) return { error: 'full' };
  const a = cleanPlayerName(rawA);
  const b = cleanPlayerName(rawB);
  if (!a || !b) return { error: 'names' };
  if (a.toLowerCase() === b.toLowerCase()) return { error: 'same' };
  const others = namesInCup({ ...cup, matches: { ...cup.matches, [id]: { ...m0, a: null, b: null } } });
  if (others.has(a.toLowerCase()) || others.has(b.toLowerCase())) return { error: 'taken' };
  const next = clone(cup);
  const m = next.matches[id];
  if (m) {
    m.a = a;
    m.b = b;
  }
  return next;
}

/** Take a queued round-1 duel out again (its slot becomes empty). */
export function removeDuel(cup: Cup, id: string): Cup {
  const m0 = cup.matches[id];
  if (!m0 || m0.status !== 'queued' || m0.round !== 1 || cup.round1Closed) return cup;
  const next = clone(cup);
  next.matches[id] = emptyMatch(m0.round, m0.slot);
  return next;
}

/** On the laptops now (only one duel can be live). */
export function markLive(cup: Cup, id: string): Cup {
  const m0 = cup.matches[id];
  if (!m0 || m0.status !== 'queued' || liveMatch(cup)) return cup;
  const next = clone(cup);
  const m = next.matches[id];
  if (m) m.status = 'live';
  return next;
}

/** Duel stopped / taken off the laptops before a result: back in the queue. */
export function unmarkLive(cup: Cup, id: string): Cup {
  const m0 = cup.matches[id];
  if (!m0 || m0.status !== 'live') return cup;
  const next = clone(cup);
  const m = next.matches[id];
  if (m) m.status = 'queued';
  return next;
}

export interface DuelOutcome {
  scoreA: number;
  scoreB: number;
  statsA: MatchStats;
  statsB: MatchStats;
  /** null = tie */
  winner: Side | null;
}

/**
 * The result of a live duel. Tie → the duel stays on the laptops for a rematch (status live).
 * A win → done, and the bracket moves on (fast-mode pairing, byes, champion).
 */
export function recordResult(cup: Cup, id: string, o: DuelOutcome, now: number): Cup {
  const m0 = cup.matches[id];
  if (!m0 || (m0.status !== 'live' && m0.status !== 'queued')) return cup;
  const next = clone(cup);
  const m = next.matches[id];
  if (!m) return cup;
  m.scoreA = o.scoreA;
  m.scoreB = o.scoreB;
  m.statsA = o.statsA;
  m.statsB = o.statsB;
  if (o.winner === null) {
    m.status = 'live';
    return next;
  }
  m.status = 'done';
  m.winner = o.winner;
  m.finishedAt = now;
  return settle(next);
}

/** Not enough players: remove the empty round-1 slots (an odd winner count later gives a bye). */
export function closeRound1(cup: Cup): Cup {
  if (cup.round1Closed) return cup;
  const filled = roundMatches(cup, 1).filter((m) => m.status !== 'empty').length;
  if (filled === 0) return cup;
  const next = clone(cup);
  next.round1Closed = true;
  for (const m of roundMatches(next, 1)) if (m.status === 'empty') next.matches[m.id] = { ...m, status: 'removed' };
  return settle(next);
}

function fill(cup: Cup, round: number, pairs: ReadonlyArray<readonly [string, string | null]>): void {
  const slots = roundMatches(cup, round, true).filter((m) => m.status === 'empty');
  pairs.forEach(([a, b], i) => {
    const m = slots[i];
    if (!m) return;
    cup.matches[m.id] = { ...m, a, b, status: b === null ? 'bye' : 'queued', winner: b === null ? 'a' : null };
  });
}

function removeEmpty(cup: Cup, round: number): void {
  for (const m of roundMatches(cup, round)) if (m.status === 'empty') cup.matches[m.id] = { ...m, status: 'removed' };
}

/**
 * Moves the bracket on after any change: champion when one player is left, fast-mode pairing as
 * soon as two winners are free, a bye for the last free winner of a finished round, unused
 * slots removed.
 */
export function settle(cup0: Cup): Cup {
  const cup = clone(cup0);
  const rounds = roundCount(cup.size);
  for (let r = 1; r <= rounds; r++) {
    const complete = roundComplete(cup, r);
    const winners = winnersOf(cup, r);
    if (complete && (r === rounds || winners.length === 1)) {
      cup.champion = winners[0] ?? null;
      cup.status = 'done';
      for (let later = r + 1; later <= rounds; later++) removeEmpty(cup, later);
      break;
    }
    if (r === rounds) break;
    const nextRound = r + 1;
    if (cup.pairing === 'fast') {
      const placed = placedIn(cup, nextRound);
      const free = winners.filter((w) => !placed.has(w));
      const pairs: Array<[string, string | null]> = [];
      while (free.length >= 2) pairs.push([free.shift() as string, free.shift() as string]);
      if (complete && free.length === 1) pairs.push([free.shift() as string, null]);
      fill(cup, nextRound, pairs);
      if (complete) removeEmpty(cup, nextRound);
    }
    if (!complete) break;
  }
  return cup;
}

// ---- random draw (draw mode) -----------------------------------------------------------------

export type DrawPairs = Array<[string, string | null]>;

/** The draw for `round` can happen: draw mode, previous round finished, not drawn yet. */
export function canDraw(cup: Cup, round: number): boolean {
  return (
    cup.pairing === 'draw' &&
    cup.status === 'open' &&
    round >= 2 &&
    !cup.drawn.includes(round) &&
    roundComplete(cup, round - 1) &&
    winnersOf(cup, round - 1).length >= 2
  );
}

/** Why the draw is locked: "unlocks after QF 3 + 4" / "unlocks when round 1 is full or closed". */
export function drawLockReason(cup: Cup, round: number): string {
  const prev = round - 1;
  const ms = roundMatches(cup, prev);
  if (prev === 1 && ms.some((m) => m.status === 'empty')) return 'unlocks when round 1 is full or closed';
  const open = ms.filter((m) => m.status !== 'done' && m.status !== 'bye');
  if (open.length === 0) return '';
  const abbr = matchShort(cup.size, open[0] as Match).split(' ')[0];
  return `unlocks after ${abbr} ${open.map((m) => m.slot + 1).join(' + ')}`;
}

/** A shuffled proposal: winners paired in random order; an odd one out gets a free pass. */
export function proposeDraw(cup: Cup, round: number, rng: () => number): DrawPairs {
  const pool = shuffled(winnersOf(cup, round - 1), rng);
  const pairs: DrawPairs = [];
  while (pool.length >= 2) pairs.push([pool.shift() as string, pool.shift() as string]);
  if (pool.length === 1) pairs.push([pool.shift() as string, null]);
  return pairs;
}

/** Confirm a draw: pairs go into the round's slots, unused slots are removed. */
export function applyDraw(cup: Cup, round: number, pairs: DrawPairs): Cup {
  if (!canDraw(cup, round)) return cup;
  const next = clone(cup);
  fill(next, round, pairs);
  removeEmpty(next, round);
  next.drawn.push(round);
  return settle(next);
}

// ---- champion path ---------------------------------------------------------------------------

export interface PathStep {
  roundName: string;
  /** null = free pass */
  opponent: string | null;
  score: number | null;
  oppScore: number | null;
}

/** How the champion got there, round by round. */
export function championPath(cup: Cup, name: string): PathStep[] {
  return Object.values(cup.matches)
    .filter((m) => (m.status === 'done' || m.status === 'bye') && winnerName(m) === name)
    .sort((a, b) => a.round - b.round)
    .map((m) => {
      const mine = m.winner === 'b' ? 'b' : 'a';
      return {
        roundName: roundName(cup.size, m.round),
        opponent: m.status === 'bye' ? null : mine === 'a' ? m.b : m.a,
        score: mine === 'a' ? m.scoreA : m.scoreB,
        oppScore: mine === 'a' ? m.scoreB : m.scoreA,
      };
    });
}

// ---- parsing ---------------------------------------------------------------------------------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const STATUSES: ReadonlyArray<MatchStatus> = ['empty', 'queued', 'live', 'done', 'bye', 'removed'];

function parseStats(v: unknown): MatchStats | null {
  return isRecord(v) ? { wpm: num(v.wpm), acc: num(v.acc) } : null;
}

/** Typed cup from `cups/{id}`; null when missing or broken. */
export function parseCup(id: string, raw: unknown): Cup | null {
  if (!isRecord(raw) || !isRecord(raw.matches)) return null;
  const size = raw.size === 4 || raw.size === 16 ? raw.size : raw.size === 8 ? 8 : null;
  if (!size) return null;
  const matches: Record<string, Match> = {};
  for (const [k, v] of Object.entries(raw.matches)) {
    if (!isRecord(v)) continue;
    const status = STATUSES.find((s) => s === v.status) ?? 'empty';
    matches[k] = {
      id: k,
      round: num(v.round, 1),
      slot: num(v.slot),
      a: strOrNull(v.a),
      b: strOrNull(v.b),
      status,
      winner: v.winner === 'a' || v.winner === 'b' ? v.winner : null,
      scoreA: numOrNull(v.scoreA),
      scoreB: numOrNull(v.scoreB),
      statsA: parseStats(v.statsA),
      statsB: parseStats(v.statsB),
      finishedAt: numOrNull(v.finishedAt),
    };
  }
  return {
    id,
    name: typeof raw.name === 'string' ? raw.name : 'Cup',
    size,
    difficulty: raw.difficulty === 'easy' || raw.difficulty === 'hard' ? raw.difficulty : 'average',
    duration: num(raw.duration, 60),
    lang: raw.lang === 'uz' ? 'uz' : 'en',
    pairing: raw.pairing === 'fast' ? 'fast' : 'draw',
    status: raw.status === 'done' ? 'done' : 'open',
    createdAt: num(raw.createdAt),
    champion: strOrNull(raw.champion),
    round1Closed: raw.round1Closed === true,
    drawn: Array.isArray(raw.drawn) ? raw.drawn.filter((x): x is number => typeof x === 'number') : [],
    matches,
  };
}

/** The cup as stored (null fields dropped by the database anyway). */
export function serializeCup(cup: Cup): Record<string, unknown> {
  const { id: _id, ...rest } = cup;
  void _id;
  return rest;
}
