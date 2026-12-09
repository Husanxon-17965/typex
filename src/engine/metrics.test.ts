import { describe, expect, it } from 'vitest';
import {
  accuracyFrom,
  compareStats,
  computeStats,
  consistencyFrom,
  errorTimes,
  scoreFrom,
  speedSamples,
  wpmFrom,
  type Stroke,
} from './metrics';

/** n correct strokes evenly spread over `ms` */
function even(n: number, ms: number): Stroke[] {
  return Array.from({ length: n }, (_, i) => ({ t: ((i + 1) * ms) / n, ok: true }));
}

describe('basic formulas', () => {
  it('wpm = (chars / 5) / minutes', () => {
    expect(wpmFrom(300, 60000)).toBe(60);
    expect(wpmFrom(150, 30000)).toBe(60);
    expect(wpmFrom(10, 0)).toBe(0);
  });
  it('accuracy = good / all keystrokes', () => {
    expect(accuracyFrom(97, 100)).toBe(97);
    expect(accuracyFrom(0, 0)).toBe(100);
  });
  it('score = round(wpm × acc / 100)', () => {
    expect(scoreFrom(84, 96)).toBe(81);
    expect(scoreFrom(76, 94)).toBe(71);
  });
});

describe('computeStats', () => {
  it('counts correct and wrong keystrokes', () => {
    const strokes: Stroke[] = [...even(300, 60000)];
    strokes.splice(10, 0, { t: 2000, ok: false }, { t: 2001, ok: false });
    const s = computeStats(strokes, 60000, false);
    expect(s.correct).toBe(300);
    expect(s.wrong).toBe(2);
    expect(s.keys).toBe(302);
    expect(s.wpm).toBe(60);
    expect(s.raw).toBeCloseTo(60.4);
    expect(s.acc).toBeCloseTo((300 / 302) * 100);
    expect(s.score).toBe(60);
  });
  it('uses the finish time when finished early', () => {
    const s = computeStats(even(100, 20000), 20000, true);
    expect(s.wpm).toBe(60);
    expect(s.finished).toBe(true);
  });
});

describe('speedSamples', () => {
  it('gives one sample per second with cumulative wpm and per-second raw', () => {
    const samples = speedSamples(even(50, 10000), 10000);
    expect(samples).toHaveLength(10);
    for (const s of samples) {
      expect(s.raw).toBeCloseTo(60);
      expect(s.wpm).toBeCloseTo(60);
    }
  });
  it('drops a trailing partial second under 0.5 s', () => {
    expect(speedSamples(even(10, 2300), 2300)).toHaveLength(2);
    expect(speedSamples(even(10, 2600), 2600)).toHaveLength(3);
  });
  it('returns nothing for zero time', () => {
    expect(speedSamples([], 0)).toEqual([]);
  });
});

describe('consistencyFrom', () => {
  it('is 100 for a perfectly steady typist', () => {
    expect(consistencyFrom([60, 60, 60, 60])).toBe(100);
  });
  it('drops with uneven speed and stays within 0–100', () => {
    const c = consistencyFrom([30, 90, 30, 90]);
    expect(c).toBeCloseTo(50);
    expect(consistencyFrom([0, 0, 300, 0])).toBe(0);
    expect(consistencyFrom([])).toBe(0);
  });
});

describe('compareStats (winner = highest score; tie-break accuracy, then wpm)', () => {
  it('higher score wins', () => {
    expect(compareStats({ score: 81, acc: 96, wpm: 84 }, { score: 71, acc: 94, wpm: 76 })).toBeGreaterThan(0);
  });
  it('equal score → higher accuracy wins', () => {
    expect(compareStats({ score: 70, acc: 99, wpm: 71 }, { score: 70, acc: 90, wpm: 78 })).toBeGreaterThan(0);
  });
  it('equal score and accuracy → higher wpm wins', () => {
    expect(compareStats({ score: 70, acc: 95, wpm: 73.6 }, { score: 70, acc: 95.2, wpm: 73.1 })).toBeGreaterThan(0);
  });
  it('everything equal (as shown on screen) → tie', () => {
    expect(compareStats({ score: 70, acc: 95.1, wpm: 73.2 }, { score: 70, acc: 94.9, wpm: 72.8 })).toBe(0);
  });
});

it('errorTimes lists wrong keystrokes in seconds', () => {
  expect(errorTimes([{ t: 500, ok: true }, { t: 1500, ok: false }, { t: 2500, ok: false }])).toEqual([1.5, 2.5]);
});
