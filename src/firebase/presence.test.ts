import { describe, expect, it } from 'vitest';
import { bannerVisible } from './presence';

describe('bannerVisible', () => {
  it('hides while connected', () => {
    expect(bannerVisible(true, true, true)).toBe(false);
  });
  it('waits for the grace time on the first connect', () => {
    expect(bannerVisible(null, false, false)).toBe(false);
    expect(bannerVisible(false, false, false)).toBe(false);
    expect(bannerVisible(false, false, true)).toBe(true);
  });
  it('shows at once after a drop', () => {
    expect(bannerVisible(false, true, false)).toBe(true);
  });
});
