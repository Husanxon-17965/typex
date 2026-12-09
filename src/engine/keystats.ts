import { BOARD_ROWS, boardKey } from './keys';

export interface KeyAverage {
  key: string;
  /** average time to find the key, ms */
  avg: number;
  samples: number;
}

export type HeatLevel = 0 | 1 | 2 | 3;

export const MIN_KEY_SAMPLES = 3;

/** Average per key, only keys with ≥ 3 samples, slowest first. */
export function keyAverages(keyTimes: ReadonlyMap<string, ReadonlyArray<number>>): KeyAverage[] {
  const out: KeyAverage[] = [];
  for (const [key, list] of keyTimes) {
    if (key === ' ' || list.length < MIN_KEY_SAMPLES) continue;
    out.push({ key, avg: list.reduce((a, b) => a + b, 0) / list.length, samples: list.length });
  }
  return out.sort((a, b) => b.avg - a.avg);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

/**
 * Heat level per keyboard key: only keys clearly slower than your median (> 10 %) light up.
 * Slowest 2 → 3, next 2 → 2, next 3 → 1. Keys without data are 0.
 */
export function heatLevels(averages: ReadonlyArray<KeyAverage>): Record<string, HeatLevel> {
  const levels: Record<string, HeatLevel> = {};
  for (const k of BOARD_ROWS.flat()) levels[k] = 0;
  const onBoard = averages.filter((a) => boardKey(a.key) === a.key);
  const m = median(averages.map((a) => a.avg));
  onBoard
    .filter((a) => a.avg > m * 1.1)
    .slice(0, 7)
    .forEach((a, i) => {
      levels[a.key] = i < 2 ? 3 : i < 4 ? 2 : 1;
    });
  return levels;
}
