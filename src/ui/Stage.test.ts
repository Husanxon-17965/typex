import { describe, expect, it } from 'vitest';
import { fitScale, isPhoneLayout, stageLayout } from './Stage';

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
  it('falls back to 1 for empty viewports', () => {
    expect(fitScale(0, 0)).toBe(1);
  });
});

describe('stageLayout', () => {
  it('is exactly the design at 1440×900', () => {
    expect(stageLayout(1440, 900)).toEqual({ phone: false, scale: 1, width: 1440, height: 900, extraX: 0, extraY: 0 });
  });

  it('always fills the whole viewport', () => {
    for (const [vw, vh] of [
      [1920, 960],
      [1366, 657],
      [1280, 720],
      [1024, 768],
      [1280, 1024],
    ] as const) {
      const l = stageLayout(vw, vh);
      expect(l.width * l.scale).toBeCloseTo(vw);
      expect(l.height * l.scale).toBeCloseTo(vh);
      expect(l.width).toBeGreaterThanOrEqual(1440 - 1e-9);
      expect(l.height).toBeGreaterThanOrEqual(900 - 1e-9);
    }
  });

  it('a wide window gets extra room left/right, a tall one top/bottom', () => {
    const wide = stageLayout(1920, 960);
    expect(wide.extraY).toBe(0);
    expect(wide.extraX).toBeGreaterThan(0);
    const tall = stageLayout(1280, 1024);
    expect(tall.extraX).toBe(0);
    expect(tall.extraY).toBeGreaterThan(0);
  });
});

describe('isPhoneLayout', () => {
  it('phones and small tablets, portrait or landscape, get the phone layout', () => {
    for (const [vw, vh] of [
      [390, 844],
      [360, 740],
      [844, 390],
      [768, 1024],
      [915, 412],
    ] as const) {
      expect(isPhoneLayout(vw, vh)).toBe(true);
      expect(stageLayout(vw, vh)).toMatchObject({ phone: true, scale: 1, width: vw, height: vh });
    }
  });

  it('laptops keep the scaled design canvas', () => {
    for (const [vw, vh] of [
      [1440, 900],
      [1366, 657],
      [1280, 720],
      [1024, 768],
      [1920, 960],
    ] as const) {
      expect(isPhoneLayout(vw, vh)).toBe(false);
    }
    expect(isPhoneLayout(0, 0)).toBe(false);
  });
});
