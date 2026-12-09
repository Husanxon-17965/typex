import { describe, expect, it } from 'vitest';
import { boardKey, typedChar } from './keys';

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
