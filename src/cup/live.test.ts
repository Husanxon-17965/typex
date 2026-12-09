import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../content/rng';
import {
  clockOk,
  duelIsOver,
  duelLabel,
  duelResults,
  isCupCode,
  isIdentifying,
  makeCupCode,
  nextRoundName,
  normalizeCupCode,
  parseLive,
  parseStations,
  progressOf,
  scoreLead,
} from './live';

const prog = (race: number, wpm: number, acc: number, extra: Record<string, unknown> = {}) => ({
  race,
  correct: 10,
  keys: 10,
  wpm,
  acc,
  ...extra,
});

describe('parseLive', () => {
  it('missing or broken → idle test duel with defaults', () => {
    const l = parseLive(null);
    expect(l.phase).toBe('idle');
    expect(l.mode).toBe('test');
    expect(l.names).toEqual({ A: 'Laptop A', B: 'Laptop B' });
    expect(parseLive({ phase: 'nonsense' }).phase).toBe('idle');
  });
  it('reads a cup duel', () => {
    const l = parseLive({
      mode: 'cup',
      cupId: 'c1',
      roundName: 'Quarter-final',
      matchNo: 3,
      road: ['Quarter', 'Semi', 'Final'],
      names: { A: 'Aziz', B: 'Malika' },
      difficulty: 'hard',
      duration: 60,
      lang: 'uz',
      phase: 'running',
      runId: 2,
      progress: { A: prog(2, 80, 95), B: 'junk' },
    });
    expect(l.mode).toBe('cup');
    expect(l.names.B).toBe('Malika');
    expect(l.progress.A?.wpm).toBe(80);
    expect(l.progress.B).toBeUndefined();
    expect(duelLabel(l)).toBe('QUARTER-FINAL · MATCH 3');
    expect(nextRoundName(l)).toBe('semi-final');
    expect(duelLabel(parseLive({ mode: 'test' }))).toBe('TEST DUEL');
    expect(nextRoundName(parseLive({ road: ['Final'] }))).toBeNull();
    expect(nextRoundName(parseLive({ road: ['Semi', 'Final'] }))).toBe('final');
  });
});

describe('duel', () => {
  const base = { phase: 'running', runId: 2, startAt: 1000, endAt: 16000 };

  it('ignores progress from an earlier run', () => {
    const l = parseLive({ ...base, progress: { A: prog(1, 80, 95), B: prog(2, 50, 90) } });
    expect(progressOf(l, 'A')).toBeNull();
    expect(progressOf(l, 'B')?.wpm).toBe(50);
  });

  it('is over when both finished, or at end + grace', () => {
    const one = parseLive({ ...base, progress: { A: prog(2, 1, 1, { finishedAt: 5 }), B: prog(2, 1, 1) } });
    expect(duelIsOver(one, 9000)).toBe(false);
    expect(duelIsOver(one, 18499)).toBe(false);
    expect(duelIsOver(one, 18500)).toBe(true);
    // final writes from both: over right away, no grace wait
    const finals = parseLive({ ...base, progress: { A: prog(2, 1, 1, { final: true }), B: prog(2, 1, 1, { final: true }) } });
    expect(duelIsOver(finals, 16010)).toBe(true);
    const oneFinal = parseLive({ ...base, progress: { A: prog(2, 1, 1, { final: true }), B: prog(2, 1, 1) } });
    expect(duelIsOver(oneFinal, 16010)).toBe(false);
    const both = parseLive({ ...base, progress: { A: prog(2, 1, 1, { finishedAt: 5 }), B: prog(2, 1, 1, { finishedAt: 6 }) } });
    expect(duelIsOver(both, 9000)).toBe(true);
    expect(duelIsOver(parseLive({ ...base, phase: 'results' }), 99999)).toBe(false);
  });

  it('winner by score, then accuracy, then wpm; equal = tie', () => {
    const win = duelResults(parseLive({ ...base, progress: { A: prog(2, 84, 96), B: prog(2, 76, 94) } }));
    expect(win.winner).toBe('A');
    expect(win.A.score).toBe(81);
    expect(win.B.score).toBe(71);
    const byAcc = duelResults(parseLive({ ...base, progress: { A: prog(2, 80, 90), B: prog(2, 75, 96) } }));
    expect(byAcc.winner).toBe('B'); // both score 72
    const tie = duelResults(parseLive({ ...base, progress: { A: prog(2, 60, 90), B: prog(2, 60, 90) } }));
    expect(tie).toMatchObject({ winner: null, tie: true });
    const noShow = duelResults(parseLive({ ...base, progress: { A: prog(2, 30, 90) } }));
    expect(noShow.winner).toBe('A');
  });

  it('score lead', () => {
    const l = parseLive({ ...base, progress: { A: prog(2, 84, 96), B: prog(2, 76, 94) } });
    expect(scoreLead(l, 'A')).toBe(10);
    expect(scoreLead(l, 'B')).toBe(-10);
  });
});

describe('cup code', () => {
  it('makes DX-#### codes', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 50; i++) expect(isCupCode(makeCupCode(rng))).toBe(true);
  });
  it('normalises typing', () => {
    expect(normalizeCupCode('dx4821')).toBe('DX-4821');
    expect(normalizeCupCode(' dx - 48 ')).toBe('DX-48');
    expect(normalizeCupCode('d')).toBe('D');
    expect(normalizeCupCode('DX-48211')).toBe('DX48211'); // too long: left as typed, not a valid code
    expect(isCupCode('DX-482')).toBe(false);
  });
});

describe('stations', () => {
  it('parses both seats and skips junk', () => {
    const s = parseStations({ A: { uid: 'a', online: true, clockError: 8, deviceLabel: 'Chrome on Windows' }, B: 5, C: { uid: 'c' } });
    expect(s.A?.deviceLabel).toBe('Chrome on Windows');
    expect(s.B).toBeUndefined();
    expect(clockOk(s.A)).toBe(true);
    expect(clockOk(parseStations({ A: { uid: 'a', online: true, clockError: 90 } }).A)).toBe(false);
  });
  it('identify flashes for 3 seconds', () => {
    const s = parseStations({ A: { uid: 'a', identifyAt: 10_000 } }).A;
    expect(isIdentifying(s, 9_500)).toBe(true);
    expect(isIdentifying(s, 12_999)).toBe(true);
    expect(isIdentifying(s, 13_000)).toBe(false);
  });
});
