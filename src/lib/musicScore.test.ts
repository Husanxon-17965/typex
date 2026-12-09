import { describe, expect, it } from 'vitest';
import { BARS_PER_CYCLE, STEPS_PER_BAR, midiToHz, voicesAt } from './musicScore';

const CYCLE = STEPS_PER_BAR * BARS_PER_CYCLE;
const kinds = (step: number) => voicesAt(step).map((v) => v.kind);

describe('music score', () => {
  it('starts every bar with a pad chord and a bass note', () => {
    for (let bar = 0; bar < BARS_PER_CYCLE; bar++) {
      expect(kinds(bar * STEPS_PER_BAR)).toEqual(expect.arrayContaining(['pad', 'bass', 'kick']));
    }
  });

  it('keeps the arpeggio out of the 4-bar intro', () => {
    for (let s = 0; s < 4 * STEPS_PER_BAR; s++) expect(kinds(s)).not.toContain('arp');
    const later = Array.from({ length: STEPS_PER_BAR }, (_, i) => kinds(4 * STEPS_PER_BAR + i)).flat();
    expect(later).toContain('arp');
  });

  it('loops every cycle', () => {
    for (let s = 0; s < CYCLE; s += 7) expect(voicesAt(s + CYCLE)).toEqual(voicesAt(s));
  });

  it('keeps notes in a comfortable range', () => {
    for (let s = 0; s < CYCLE; s++) {
      for (const v of voicesAt(s)) {
        if (v.kind === 'arp') expect(v.note).toBeLessThanOrEqual(84);
        if (v.kind === 'bass') expect(v.note).toBeGreaterThanOrEqual(36);
      }
    }
  });

  it('converts MIDI to Hz', () => {
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(57)).toBeCloseTo(220);
  });
});
