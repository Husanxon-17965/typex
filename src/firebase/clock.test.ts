import { describe, expect, it } from 'vitest';
import { clockLabel, estimateOffset, readProbe } from './clock';

describe('estimateOffset', () => {
  it('returns null without usable samples', () => {
    expect(estimateOffset([])).toBeNull();
    expect(estimateOffset([{ sentAt: 10, ackAt: 5, serverTime: 0 }])).toBeNull();
  });
  it('assumes the server wrote halfway through the round trip', () => {
    // local 1000 → 1040, server says 6020: midpoint 1020 → offset 5000, error ±20
    expect(estimateOffset([{ sentAt: 1000, ackAt: 1040, serverTime: 6020 }])).toEqual({
      offset: 5000,
      rtt: 40,
      error: 20,
    });
  });
  it('keeps the sample with the smallest round trip', () => {
    const est = estimateOffset([
      { sentAt: 0, ackAt: 300, serverTime: 900 }, // slow, skewed
      { sentAt: 1000, ackAt: 1016, serverTime: 1508 },
      { sentAt: 2000, ackAt: 2100, serverTime: 2560 },
    ]);
    expect(est).toEqual({ offset: 500, rtt: 16, error: 8 });
  });
  it('handles a server clock behind ours', () => {
    expect(estimateOffset([{ sentAt: 5000, ackAt: 5010, serverTime: 3005 }])?.offset).toBe(-2000);
  });
});

describe('clockLabel', () => {
  it('matches the admin copy', () => {
    expect(clockLabel({ offset: 3, rtt: 16, error: 8 })).toBe('clock in sync (±8 ms)');
    expect(clockLabel(null)).toBe('syncing clock…');
  });
});

describe('readProbe', () => {
  it('accepts only our own probe', () => {
    expect(readProbe({ t: 123, n: 'abc' }, 'abc')).toBe(123);
    expect(readProbe({ t: 123, n: 'other-tab' }, 'abc')).toBeNull();
    expect(readProbe(123, 'abc')).toBeNull();
    expect(readProbe(null, 'abc')).toBeNull();
  });
});
