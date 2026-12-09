import { describe, expect, it } from 'vitest';
import { boardKey, diffInput, INPUT_SENTINEL, typedChar } from './keys';

describe('typedChar', () => {
  it('returns printable single characters', () => {
    expect(typedChar({ key: 'a' })).toBe('a');
    expect(typedChar({ key: 'A' })).toBe('A');
    expect(typedChar({ key: ' ' })).toBe(' ');
    expect(typedChar({ key: ';' })).toBe(';');
  });
  it('normalises typed apostrophes', () => {
    expect(typedChar({ key: '’' })).toBe("'");
    expect(typedChar({ key: '`' })).toBe("'");
  });
  it('ignores special keys and combos', () => {
    for (const key of ['Tab', 'Enter', 'Escape', 'Shift', 'Backspace', 'ArrowLeft', 'Dead', 'F5']) {
      expect(typedChar({ key })).toBeNull();
    }
    expect(typedChar({ key: 'c', ctrlKey: true })).toBeNull();
    expect(typedChar({ key: 'v', metaKey: true })).toBeNull();
    expect(typedChar({ key: 'a', altKey: true })).toBeNull();
    expect(typedChar({ key: 'a', isComposing: true })).toBeNull();
  });
  it('allows AltGr characters', () => {
    expect(typedChar({ key: '@', ctrlKey: true, altKey: true, altGraph: true })).toBe('@');
  });
});

describe('boardKey', () => {
  it('maps capitals and shifted symbols to their physical key', () => {
    expect(boardKey('P')).toBe('p');
    expect(boardKey(':')).toBe(';');
    expect(boardKey('?')).toBe('/');
    expect(boardKey('<')).toBe(',');
  });
  it('is null for keys not on the small keyboard', () => {
    expect(boardKey(' ')).toBeNull();
    expect(boardKey('7')).toBeNull();
    expect(boardKey('(')).toBeNull();
  });
});

describe('diffInput (phone keyboards)', () => {
  const S = INPUT_SENTINEL;
  it('a typed letter', () => {
    expect(diffInput(S, `${S}h`)).toEqual({ back: 0, chars: ['h'] });
  });
  it('Android composing a word sends the whole word each time: only the new letter counts', () => {
    expect(diffInput(`${S}he`, `${S}hel`)).toEqual({ back: 0, chars: ['l'] });
  });
  it('Backspace, also into the sentinel on an empty field', () => {
    expect(diffInput(`${S}hel`, `${S}he`)).toEqual({ back: 1, chars: [] });
    expect(diffInput(S, '_')).toEqual({ back: 1, chars: [] });
  });
  it('a keyboard rewriting the end of a word = Backspaces + the new letters', () => {
    expect(diffInput(`${S}teh`, `${S}the`)).toEqual({ back: 2, chars: ['h', 'e'] });
  });
  it('normalises smart quotes from phone keyboards', () => {
    expect(diffInput(`${S}o`, `${S}o’`)).toEqual({ back: 0, chars: ["'"] });
  });
  it('nothing changed', () => {
    expect(diffInput(`${S}ab`, `${S}ab`)).toEqual({ back: 0, chars: [] });
  });
});
