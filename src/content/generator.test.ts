import { describe, expect, it } from 'vitest';
import { generateText, isSentence, minLength } from './generator';
import { mulberry32, shuffled } from './rng';
import { TEXTS, type Difficulty, type Lang } from './texts';

describe('mulberry32', () => {
  it('is deterministic per seed and in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('shuffle keeps every item', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect([...shuffled(items, mulberry32(3))].sort()).toEqual(items);
  });
});

describe('generateText', () => {
  const combos: Array<[Lang, Difficulty]> = [];
  for (const l of ['en', 'uz'] as const) for (const d of ['easy', 'average', 'hard'] as const) combos.push([l, d]);

  it.each(combos)('%s %s: same seed → same text, long enough for 220 WPM', (lang, difficulty) => {
    for (const durationSec of [15, 30, 60, 120]) {
      const a = generateText({ lang, difficulty, durationSec, seed: 123 });
      const b = generateText({ lang, difficulty, durationSec, seed: 123 });
      expect(a).toBe(b);
      expect(a.length).toBeGreaterThanOrEqual(minLength(durationSec));
      expect(a).not.toMatch(/\s{2,}|^\s|\s$/);
    }
  });

  it('different seeds give different texts', () => {
    const a = generateText({ lang: 'en', difficulty: 'average', durationSec: 60, seed: 1 });
    const b = generateText({ lang: 'en', difficulty: 'average', durationSec: 60, seed: 2 });
    expect(a).not.toBe(b);
  });

  it('easy: lowercase words, no punctuation, no word twice in a row', () => {
    for (const lang of ['en', 'uz'] as const) {
      const text = generateText({ lang, difficulty: 'easy', durationSec: 60, seed: 9 });
      expect(text).toBe(text.toLowerCase());
      expect(text).toMatch(/^[\p{L}' ]+$/u);
      const words = text.split(' ');
      for (let i = 1; i < words.length; i++) expect(words[i]).not.toBe(words[i - 1]);
    }
  });

  it('average: whole sentences with capitals and punctuation', () => {
    const text = generateText({ lang: 'en', difficulty: 'average', durationSec: 30, seed: 5 });
    expect(text[0]).toMatch(/[A-Z]/);
    expect(text).toMatch(/[.!?]$/);
    for (const s of TEXTS.en.average) if (text.startsWith(s)) return;
    throw new Error('text does not start with a known sentence');
  });

  it('hard: roughly half code lines, half sentences', () => {
    const text = generateText({ lang: 'en', difficulty: 'hard', durationSec: 120, seed: 11 });
    const code = TEXTS.en.hard.filter((l) => !isSentence(l));
    const sentences = TEXTS.en.hard.filter(isSentence);
    let c = 0;
    let s = 0;
    let rest = text;
    while (rest.length) {
      const hitC = code.find((l) => rest.startsWith(l));
      const hitS = sentences.find((l) => rest.startsWith(l));
      const hit = hitC ?? hitS;
      if (!hit) throw new Error(`unknown piece at: ${rest.slice(0, 30)}`);
      if (hitC) c++;
      else s++;
      rest = rest.slice(hit.length).trimStart();
    }
    expect(Math.abs(c - s)).toBeLessThanOrEqual(1);
  });

  it('classifies hard lines', () => {
    expect(isSentence('Q4 revenue grew by 23.5% to $1,250,000.')).toBe(true);
    expect(isSentence('Ticket #1042: "Login fails when the password has a % sign."')).toBe(true);
    expect(isSentence('2.4.1-versiyada 13 ta xato tuzatildi va 5 ta yangi imkoniyat qo\'shildi.')).toBe(true);
    expect(isSentence('SELECT name, wpm FROM results WHERE wpm > 80 ORDER BY wpm DESC;')).toBe(false);
    expect(isSentence('const score = Math.round(wpm * (acc / 100));')).toBe(false);
    expect(isSentence('https://example.com/room?code=K7P2&mode=friend')).toBe(false);
  });

  it('is normalised (no curly quotes or dashes)', () => {
    const bank = { ...TEXTS, en: { ...TEXTS.en, average: ['It’s a “good” day — really.'] } };
    expect(generateText({ lang: 'en', difficulty: 'average', durationSec: 1, seed: 1 }, bank)).toBe(
      'It\'s a "good" day - really.',
    );
  });
});
