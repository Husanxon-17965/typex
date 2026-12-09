import { normalizeChar } from './normalize';

/** The parts of a KeyboardEvent the engine needs (keeps the engine DOM-free and testable). */
export interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  isComposing?: boolean;
  /** true when AltGr is held (Windows reports AltGr as Ctrl+Alt). */
  altGraph?: boolean;
}

/**
 * The character a key press types, or null when it must be ignored:
 * Ctrl/Alt/Meta combos, Tab, Enter, Esc, arrows, Shift alone, dead keys, IME composition.
 */
export function typedChar(e: KeyLike): string | null {
  if (e.isComposing) return null;
  if (!e.altGraph && (e.ctrlKey || e.altKey || e.metaKey)) return null;
  if (e.key.length !== 1) return null;
  return normalizeChar(e.key);
}

/** Keys of the slowest-keys keyboard (screen 04), row by row. */
export const BOARD_ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
];

const SHIFTED: Readonly<Record<string, string>> = { ':': ';', '<': ',', '>': '.', '?': '/' };
const BOARD = new Set(BOARD_ROWS.flat());

/** Physical key for a typed character on that keyboard (capitals count for their letter), else null. */
export function boardKey(ch: string): string | null {
  const k = SHIFTED[ch] ?? ch.toLowerCase();
  return BOARD.has(k) ? k : null;
}

/** Key used to group per-key timing: board key when there is one, else the character itself. */
export function timingKey(ch: string): string {
  return boardKey(ch) ?? ch;
}

/**
 * Phone keyboards: they report text through the input field, not key presses (Android sends
 * "Unidentified" keys, and may rewrite a whole word while it is being composed). The typing field
 * keeps a short sentinel so Backspace on an "empty" field still registers; each change of its value
 * becomes Backspaces + typed characters.
 */
export const INPUT_SENTINEL = '__';

export interface InputDiff {
  /** characters removed from the end (each one is a Backspace) */
  back: number;
  /** characters added after that, normalised */
  chars: string[];
}

export function diffInput(prev: string, next: string): InputDiff {
  let i = 0;
  while (i < prev.length && i < next.length && prev[i] === next[i]) i++;
  return { back: prev.length - i, chars: Array.from(next.slice(i)).map(normalizeChar) };
}
