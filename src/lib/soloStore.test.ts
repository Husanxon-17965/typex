import { describe, expect, it } from 'vitest';
import type { RaceStats } from '../engine/metrics';
import {
  DEFAULT_SOLO_SETTINGS,
  loadBest,
  loadHistory,
  loadSoloSettings,
  loadTestsToday,
  recordSoloResult,
  saveSoloSettings,
  settingsKey,
} from './soloStore';
import { loadOverallBestWpm } from './storage';

function stats(score: number, wpm = score, acc = 100): RaceStats {
  return { wpm, raw: wpm, acc, score, correct: 100, wrong: 0, keys: 100, elapsedMs: 60000, consistency: 90, finished: false };
}

const day1 = new Date(2026, 11, 9, 12, 0);
const day2 = new Date(2026, 11, 10, 9, 0);

describe('solo settings', () => {
  it('defaults to Average · 60 s · EN with ghost and focus on', () => {
    expect(loadSoloSettings()).toEqual(DEFAULT_SOLO_SETTINGS);
  });
  it('remembers the selection', () => {
    saveSoloSettings({ difficulty: 'hard', duration: 15, lang: 'uz', ghost: false, focus: true });
    expect(loadSoloSettings()).toEqual({ difficulty: 'hard', duration: 15, lang: 'uz', ghost: false, focus: true });
  });
  it('repairs invalid stored values', () => {
    window.localStorage.setItem('typex.solo.settings', JSON.stringify({ difficulty: 'insane', duration: 45 }));
    expect(loadSoloSettings()).toEqual(DEFAULT_SOLO_SETTINGS);
  });
  it('builds the settings key', () => {
    expect(settingsKey({ difficulty: 'average', duration: 60, lang: 'en' })).toBe('average-60-en');
  });
});

describe('recordSoloResult', () => {
  const key = 'average-60-en';

  it('first run is a personal best and stores the ghost', () => {
    const r = recordSoloResult(key, stats(70), [0, 1, 2], day1);
    expect(r).toEqual({ isPb: true, previous: null, testsToday: 1 });
    expect(loadBest(key)?.ghost).toEqual([0, 1, 2]);
    expect(loadOverallBestWpm()).toBe(70);
  });

  it('only a higher score replaces the best', () => {
    recordSoloResult(key, stats(70), [1], day1);
    const worse = recordSoloResult(key, stats(65), [2], day1);
    expect(worse.isPb).toBe(false);
    expect(loadBest(key)?.score).toBe(70);
    const better = recordSoloResult(key, stats(75), [3], day1);
    expect(better.isPb).toBe(true);
    expect(better.previous?.score).toBe(70);
    expect(loadBest(key)?.ghost).toEqual([3]);
  });

  it('keeps bests per settings', () => {
    recordSoloResult('easy-15-en', stats(90), [], day1);
    recordSoloResult(key, stats(60), [], day1);
    expect(loadBest('easy-15-en')?.score).toBe(90);
    expect(loadBest(key)?.score).toBe(60);
  });

  it('keeps the last 20 results, newest first', () => {
    for (let i = 0; i < 25; i++) recordSoloResult(key, stats(i), [], day1);
    const h = loadHistory();
    expect(h).toHaveLength(20);
    expect(h[0]?.score).toBe(24);
  });

  it('counts tests per day', () => {
    recordSoloResult(key, stats(50), [], day1);
    recordSoloResult(key, stats(50), [], day1);
    expect(loadTestsToday(day1)).toBe(2);
    expect(loadTestsToday(day2)).toBe(0);
    expect(recordSoloResult(key, stats(50), [], day2).testsToday).toBe(1);
  });
});
