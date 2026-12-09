// One normalisation for both the race text and the keyboard, so Uzbek o' / g' work with the plain
// apostrophe key and fancy quotes/dashes from the text can be typed on any keyboard.

const CHAR_MAP: Readonly<Record<string, string>> = {
  '‘': "'", // ‘
  '’': "'", // ’
  'ʻ': "'", // ʻ (Uzbek o‘)
  'ʼ': "'", // ʼ
  '`': "'",
  '´': "'", // ´
  '“': '"', // “
  '”': '"', // ”
  '–': '-', // –
  '—': '-', // —
  ' ': ' ', // no-break space
};

const CHAR_RE = /[‘’ʻʼ`´“”–— ]/g;

export function normalizeChar(ch: string): string {
  return CHAR_MAP[ch] ?? ch;
}

/** Normalise quotes/dashes, collapse whitespace (incl. newlines) to single spaces, trim. */
export function normalizeText(text: string): string {
  return text
    .replace(CHAR_RE, (c) => CHAR_MAP[c] ?? c)
    .replace(/\s+/g, ' ')
    .trim();
}
