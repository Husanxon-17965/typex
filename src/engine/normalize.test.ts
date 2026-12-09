import { describe, expect, it } from 'vitest';
import { normalizeChar, normalizeText } from './normalize';

describe('normalize', () => {
  it('maps every apostrophe variant to the plain apostrophe', () => {
    for (const c of ['‘', '’', 'ʻ', 'ʼ', '`', '´']) expect(normalizeChar(c)).toBe("'");
  });
  it('maps curly double quotes and dashes', () => {
    expect(normalizeChar('“')).toBe('"');
    expect(normalizeChar('”')).toBe('"');
    expect(normalizeChar('–')).toBe('-');
    expect(normalizeChar('—')).toBe('-');
  });
  it('leaves normal characters alone', () => {
    expect(normalizeChar('a')).toBe('a');
    expect(normalizeChar("'")).toBe("'");
  });
  it('normalises Uzbek text so o‘ can be typed with the normal key', () => {
    expect(normalizeText('do‘st  oʻzbek\ng’oya')).toBe("do'st o'zbek g'oya");
  });
  it('collapses whitespace and trims', () => {
    expect(normalizeText('  a   b\t\nc ')).toBe('a b c');
  });
});
