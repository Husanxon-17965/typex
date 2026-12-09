// The live duel on the stand laptops (`live`): every database read/write lives here.
// The admin writes the duel; each station writes only `live/progress/{seat}`.
import { onValue, ref, set, update } from 'firebase/database';
import { generateText } from '../content/generator';
import { randomSeed } from '../content/rng';
import { requireFirebase } from '../firebase/app';
import { serverNow } from '../firebase/clock';
import {
  DUEL_COUNTDOWN_MS,
  TEST_DUEL_SECONDS,
  parseLive,
  type ChampionInfo,
  type DuelResults,
  type Live,
  type Seat,
} from '../cup/live';
import type { Difficulty, Lang } from '../content/texts';

const liveRef = (path = '') => ref(requireFirebase().db, path ? `live/${path}` : 'live');

export function watchLive(cb: (live: Live) => void): () => void {
  return onValue(liveRef(), (snap) => cb(parseLive(snap.val())));
}

export interface LiveProgressWrite {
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

/** Station: its own progress (max 5/s + a final write). */
export async function writeLiveProgress(seat: Seat, p: LiveProgressWrite): Promise<void> {
  await set(liveRef(`progress/${seat}`), p);
}

// ---- admin -------------------------------------------------------------------------------

export interface DuelSetup {
  mode: 'cup' | 'test';
  cupId?: string;
  matchId?: string;
  cupName?: string;
  cupSize?: number;
  roundName?: string;
  matchNo?: number;
  road?: string[];
  drawNext?: boolean;
  names: Record<Seat, string>;
  difficulty: Difficulty;
  duration: number;
  lang: Lang;
}

/** Admin: put a duel on both laptops (match-ready screen). Starting is a separate step. */
export async function loadDuel(setup: DuelSetup): Promise<void> {
  await set(liveRef(), { ...setup, phase: 'ready', runId: 0 });
}

export function testDuelSetup(): DuelSetup {
  return {
    mode: 'test',
    names: { A: 'Laptop A', B: 'Laptop B' },
    difficulty: 'average',
    duration: TEST_DUEL_SECONDS,
    lang: 'en',
  };
}

/** Admin: new text, 3-2-1 countdown from the server clock, progress and results cleared. */
export async function startDuel(live: Live): Promise<void> {
  const seed = randomSeed();
  const text = generateText({ lang: live.lang, difficulty: live.difficulty, durationSec: live.duration, seed });
  const startAt = Math.round(serverNow()) + DUEL_COUNTDOWN_MS;
  await update(liveRef(), {
    phase: 'countdown',
    // unique per start, so progress written for an earlier duel can never count for this one
    runId: Math.max(startAt, live.runId + 1),
    seed,
    text,
    startAt,
    endAt: startAt + live.duration * 1000,
    progress: null,
    results: null,
    champion: null,
  });
}

export async function setLivePhase(phase: Live['phase']): Promise<void> {
  await set(liveRef('phase'), phase);
}

/** Admin: stop the duel; both laptops go back to the "connected" screen. */
export async function clearLive(): Promise<void> {
  await set(liveRef(), { phase: 'idle' });
}

/** Admin: the final results (phase → results), with the champion after a cup final. */
export async function publishDuelResults(results: DuelResults, champion: ChampionInfo | null = null): Promise<void> {
  await update(liveRef(), { phase: 'results', results, champion });
}

/** Admin: show the champion screen on both laptops. */
export async function setLiveChampion(champion: ChampionInfo): Promise<void> {
  await set(liveRef('champion'), champion);
}
