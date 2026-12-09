// Solo mode data. localStorage only, never sent anywhere (PLAN §5).
import { DIFFICULTIES, LANGS, type Difficulty, type Lang } from '../content/texts';
import { isGhostTrace } from '../engine/ghost';
import type { RaceStats } from '../engine/metrics';
import { KEY_SOLO_PB } from './storage';

export const SOLO_DURATIONS = [15, 30, 60, 120] as const;
export type SoloDuration = (typeof SOLO_DURATIONS)[number];

export interface SoloSettings {
  difficulty: Difficulty;
  duration: SoloDuration;
  lang: Lang;
  ghost: boolean;
  focus: boolean;
}

export const DEFAULT_SOLO_SETTINGS: SoloSettings = {
  difficulty: 'average',
  duration: 60,
  lang: 'en',
  ghost: true,
  focus: true,
};

export interface PersonalBest {
  wpm: number;
  acc: number;
  score: number;
  /** epoch ms */
  at: number;
  /** ghost trace: correct characters at each 100 ms */
  ghost: number[];
}

export interface HistoryEntry {
  key: string;
  wpm: number;
  acc: number;
  score: number;
  at: number;
}

const KEY_SETTINGS = 'typex.solo.settings';
const KEY_HISTORY = 'typex.solo.history';
const KEY_TODAY = 'typex.solo.today';
const HISTORY_MAX = 20;

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full / blocked: the game still works, it just won't remember
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function settingsKey(s: Pick<SoloSettings, 'difficulty' | 'duration' | 'lang'>): string {
  return `${s.difficulty}-${s.duration}-${s.lang}`;
}

export function loadSoloSettings(): SoloSettings {
  const v = read(KEY_SETTINGS);
  if (!isObject(v)) return { ...DEFAULT_SOLO_SETTINGS };
  const d = DEFAULT_SOLO_SETTINGS;
  return {
    difficulty: DIFFICULTIES.includes(v.difficulty as Difficulty) ? (v.difficulty as Difficulty) : d.difficulty,
    duration: SOLO_DURATIONS.includes(v.duration as SoloDuration) ? (v.duration as SoloDuration) : d.duration,
    lang: LANGS.includes(v.lang as Lang) ? (v.lang as Lang) : d.lang,
    ghost: typeof v.ghost === 'boolean' ? v.ghost : d.ghost,
    focus: typeof v.focus === 'boolean' ? v.focus : d.focus,
  };
}

export function saveSoloSettings(s: SoloSettings): void {
  write(KEY_SETTINGS, s);
}

function isPersonalBest(v: unknown): v is PersonalBest {
  return (
    isObject(v) &&
    typeof v.wpm === 'number' &&
    typeof v.acc === 'number' &&
    typeof v.score === 'number' &&
    typeof v.at === 'number' &&
    isGhostTrace(v.ghost)
  );
}

export function loadBests(): Record<string, PersonalBest> {
  const v = read(KEY_SOLO_PB);
  const out: Record<string, PersonalBest> = {};
  if (!isObject(v)) return out;
  for (const [k, entry] of Object.entries(v)) if (isPersonalBest(entry)) out[k] = entry;
  return out;
}

export function loadBest(key: string): PersonalBest | null {
  return loadBests()[key] ?? null;
}

export function loadHistory(): HistoryEntry[] {
  const v = read(KEY_HISTORY);
  return Array.isArray(v) ? (v.filter((e) => isObject(e) && typeof e.wpm === 'number') as HistoryEntry[]) : [];
}

/** Local calendar day, e.g. "2026-12-09". */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function loadTestsToday(now: Date): number {
  const v = read(KEY_TODAY);
  return isObject(v) && v.day === dayKey(now) && typeof v.count === 'number' ? v.count : 0;
}

export interface RecordOutcome {
  isPb: boolean;
  previous: PersonalBest | null;
  testsToday: number;
}

/**
 * Save a finished run: history (last 20), tests today, and the personal best for these settings.
 * The best run is the one with the highest score (that run also becomes the ghost).
 */
export function recordSoloResult(key: string, stats: RaceStats, ghost: number[], now: Date): RecordOutcome {
  const at = now.getTime();
  const previous = loadBest(key);
  const isPb = stats.correct > 0 && (previous === null || stats.score > previous.score);
  if (isPb) {
    const bests = loadBests();
    bests[key] = { wpm: stats.wpm, acc: stats.acc, score: stats.score, at, ghost };
    write(KEY_SOLO_PB, bests);
  }
  const history = [{ key, wpm: stats.wpm, acc: stats.acc, score: stats.score, at }, ...loadHistory()].slice(
    0,
    HISTORY_MAX,
  );
  write(KEY_HISTORY, history);
  const testsToday = loadTestsToday(now) + 1;
  write(KEY_TODAY, { day: dayKey(now), count: testsToday });
  return { isPb, previous, testsToday };
}
