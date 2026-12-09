import { describe, expect, it } from 'vitest';
import { buildGhostTrace, ghostPosition } from './ghost';
import { heatLevels, keyAverages } from './keystats';
import { rankFor } from './ranks';

describe('rankFor', () => {
  it('uses the plan thresholds', () => {
    expect(rankFor(0)).toBe('Turtle');
    expect(rankFor(19.4)).toBe('Turtle');
    expect(rankFor(20)).toBe('Human');
    expect(rankFor(39)).toBe('Human');
    expect(rankFor(40)).toBe('Developer');
    expect(rankFor(60)).toBe('Hacker');
    expect(rankFor(79.4)).toBe('Hacker');
    expect(rankFor(79.6)).toBe('Machine');
    expect(rankFor(150)).toBe('Machine');
  });
});

describe('ghost', () => {
  it('records correct characters at each 100 ms', () => {
    expect(buildGhostTrace([50, 100, 150, 420], 500)).toEqual([0, 2, 3, 3, 3, 4]);
  });
  it('reads the position at a time and holds the end', () => {
    const trace = [0, 2, 3, 3, 4];
    expect(ghostPosition(trace, 0)).toBe(0);
    expect(ghostPosition(trace, 150)).toBe(2);
    expect(ghostPosition(trace, 399)).toBe(3);
    expect(ghostPosition(trace, 10_000)).toBe(4);
    expect(ghostPosition([], 100)).toBe(0);
  });
});

describe('key stats', () => {
  const times = new Map<string, number[]>([
    ['a', [100, 100, 100]],
    ['s', [110, 110, 110]],
    ['d', [120, 120, 120]],
    ['f', [100, 100, 100]],
    ['p', [400, 300, 350]],
    [';', [320, 300, 310]],
    ['q', [250, 250, 250]],
    ['7', [500, 500, 500]],
    ['x', [999]], // too few samples
    [' ', [50, 50, 50]],
  ]);

  it('averages keys with at least 3 samples, slowest first, without space', () => {
    const avgs = keyAverages(times);
    expect(avgs[0]?.key).toBe('7');
    expect(avgs[1]).toEqual({ key: 'p', avg: 350, samples: 3 });
    expect(avgs.find((a) => a.key === 'x')).toBeUndefined();
    expect(avgs.find((a) => a.key === ' ')).toBeUndefined();
  });

  it('lights up only clearly slow keys on the keyboard', () => {
    const levels = heatLevels(keyAverages(times));
    expect(levels.p).toBe(3);
    expect(levels[';']).toBe(3);
    expect(levels.q).toBe(2);
    expect(levels.a).toBe(0);
    expect(levels.f).toBe(0);
    expect(levels.z).toBe(0);
    expect('7' in levels).toBe(false);
  });
});
