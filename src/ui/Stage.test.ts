import { describe, expect, it } from 'vitest';
import { fitScale } from './Stage';

describe('fitScale', () => {
  it('is 1 at the design size', () => {
    expect(fitScale(1440, 900)).toBe(1);
  });
  it('fits 1280×720 by height', () => {
    expect(fitScale(1280, 720)).toBeCloseTo(0.8);
  });
  it('fits 1024 wide by width', () => {
    expect(fitScale(1024, 768)).toBeCloseTo(1024 / 1440);
  });
  it('scales up on big screens without cutting anything off', () => {
    const s = fitScale(1920, 1080);
    expect(s).toBeCloseTo(1.2);
    expect(1440 * s).toBeLessThanOrEqual(1920);
    expect(900 * s).toBeLessThanOrEqual(1080);
  });
  it('falls back to 1 for empty viewports', () => {
    expect(fitScale(0, 0)).toBe(1);
  });
});
