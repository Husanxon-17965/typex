import raw from '../../content/texts.json';

export type Lang = 'en' | 'uz';
export type Difficulty = 'easy' | 'average' | 'hard';

export interface TextBank {
  /** single common words */
  easy: string[];
  /** sentences */
  average: string[];
  /** code lines and sentences with numbers/symbols */
  hard: string[];
}

export const LANGS: ReadonlyArray<Lang> = ['en', 'uz'];
export const DIFFICULTIES: ReadonlyArray<Difficulty> = ['easy', 'average', 'hard'];

/** Bundled with the app (works offline). Source: content/texts.json. */
export const TEXTS: Readonly<Record<Lang, TextBank>> = raw satisfies Record<Lang, TextBank>;
