import { normalizeText } from '../engine/normalize';
import { mulberry32, shuffled } from './rng';
import { TEXTS, type Difficulty, type Lang, type TextBank } from './texts';

export interface GenerateOptions {
  lang: Lang;
  difficulty: Difficulty;
  durationSec: number;
  seed: number;
}

/** Enough text for 220 WPM, so nobody runs out: duration/60 × 1100 characters. */
export function minLength(durationSec: number): number {
  return Math.ceil((durationSec / 60) * 1100);
}

/** A hard line is a sentence when it reads like one (capital or digit first, ends with . ! ?). */
export function isSentence(line: string): boolean {
  return /^[A-Z0-9]/.test(line) && /[.!?]"?$/.test(line) && line.includes(' ');
}

/** Endless shuffled deck: reshuffles when empty and never repeats the last item back to back. */
function deck(items: ReadonlyArray<string>, rng: () => number): () => string {
  if (items.length === 0) throw new Error('empty text list');
  let pile: string[] = [];
  let last: string | undefined;
  return () => {
    if (pile.length === 0) {
      pile = shuffled(items, rng);
      if (pile.length > 1 && pile[pile.length - 1] === last) {
        const first = pile[0] as string;
        pile[0] = pile[pile.length - 1] as string;
        pile[pile.length - 1] = first;
      }
    }
    last = pile.pop() as string;
    return last;
  };
}

function easyWord(words: ReadonlyArray<string>, rng: () => number): () => string {
  let last = '';
  return () => {
    let w = '';
    for (let tries = 0; tries < 5 && (w === '' || w === last); tries++) {
      w = words[Math.floor(rng() * words.length)] ?? '';
    }
    last = w;
    return w.toLowerCase().replace(/[^\p{L}' ]/gu, '');
  };
}

/** Seeded race text. Same options → exactly the same string (shared races store it anyway). */
export function generateText(opts: GenerateOptions, bank: Readonly<Record<Lang, TextBank>> = TEXTS): string {
  const rng = mulberry32(opts.seed);
  const source = bank[opts.lang];
  const target = minLength(opts.durationSec);
  let next: () => string;

  if (opts.difficulty === 'easy') {
    next = easyWord(source.easy, rng);
  } else if (opts.difficulty === 'average') {
    next = deck(source.average, rng);
  } else {
    const sentences = source.hard.filter(isSentence);
    const code = source.hard.filter((l) => !isSentence(l));
    const fromCode = code.length ? deck(code, rng) : null;
    const fromSentences = sentences.length ? deck(sentences, rng) : null;
    let useCode = rng() < 0.5;
    next = () => {
      const pick = (useCode ? fromCode : fromSentences) ?? fromCode ?? fromSentences;
      useCode = !useCode;
      if (!pick) throw new Error('empty hard list');
      return pick();
    };
  }

  const parts: string[] = [];
  let length = 0;
  let empty = 0;
  while (length < target) {
    const p = normalizeText(next());
    if (!p) {
      if (++empty > 1000) throw new Error('text list has no usable entries');
      continue;
    }
    length += (parts.length > 0 ? 1 : 0) + p.length; // joining space + piece
    parts.push(p);
  }
  return parts.join(' ');
}
