import { describe, expect, it } from 'vitest';
import { cleanName, KEY_SOLO_PB, loadName, loadOverallBestWpm, NAME_MAX, saveName } from './storage';

describe('name storage', () => {
  it('saves and loads the name trimmed', () => {
    saveName('  Husan  ');
    expect(loadName()).toBe('Husan');
  });
  it('caps names at 24 characters and collapses spaces', () => {
    expect(cleanName('a'.repeat(40))).toHaveLength(NAME_MAX);
    expect(cleanName('Aziz   Karimov')).toBe('Aziz Karimov');
  });
  it('is empty when nothing is stored', () => {
    expect(loadName()).toBe('');
  });
});

describe('loadOverallBestWpm', () => {
  it('is null without runs', () => {
    expect(loadOverallBestWpm()).toBeNull();
  });
  it('returns the highest wpm over all settings', () => {
    window.localStorage.setItem(
      KEY_SOLO_PB,
      JSON.stringify({ 'average-60-en': { wpm: 72.4 }, 'easy-30-en': { wpm: 86.6 }, broken: { foo: 1 } }),
    );
    expect(loadOverallBestWpm()).toBe(87);
  });
  it('survives corrupt storage', () => {
    window.localStorage.setItem(KEY_SOLO_PB, '{not json');
    expect(loadOverallBestWpm()).toBeNull();
  });
});
