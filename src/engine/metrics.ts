// Pure metric functions. All times in milliseconds.

export interface Stroke {
  /** ms since the race started */
  t: number;
  ok: boolean;
}

export interface RaceStats {
  wpm: number;
  raw: number;
  /** 0–100 */
  acc: number;
  score: number;
  /** characters that are right at the end (wpm counts these) */
  correct: number;
  /** wrong keystrokes */
  wrong: number;
  keys: number;
  elapsedMs: number;
  /** 0–100 */
  consistency: number;
  finished: boolean;
}

export interface SpeedSample {
  /** end of this sample, seconds since start */
  t: number;
  /** cumulative wpm up to t */
  wpm: number;
  /** raw speed inside this second */
  raw: number;
}

export function wpmFrom(chars: number, ms: number): number {
  return ms > 0 ? chars / 5 / (ms / 60000) : 0;
}

export function accuracyFrom(goodKeys: number, keys: number): number {
  return keys > 0 ? (goodKeys / keys) * 100 : 100;
}

export function scoreFrom(wpm: number, acc: number): number {
  return Math.round((wpm * acc) / 100);
}

/**
 * Per-second speeds. A trailing partial second shorter than 0.5 s is dropped (too noisy).
 * `correctTimes` (sorted ms) are the times of the characters that are right at the end; without
 * them the right key presses are used.
 */
export function speedSamples(
  strokes: ReadonlyArray<Stroke>,
  elapsedMs: number,
  correctTimes?: ReadonlyArray<number>,
): SpeedSample[] {
  const out: SpeedSample[] = [];
  if (elapsedMs <= 0) return out;
  const goodTimes = correctTimes ?? strokes.filter((s) => s.ok).map((s) => s.t);
  const seconds = Math.ceil(elapsedMs / 1000);
  let si = 0;
  let ci = 0;
  for (let i = 1; i <= seconds; i++) {
    const start = (i - 1) * 1000;
    const end = Math.min(i * 1000, elapsedMs);
    let keysIn = 0;
    // both lists are sorted by time: everything not yet counted up to `end` falls in this window
    for (let s = strokes[si]; s !== undefined && s.t <= end; s = strokes[++si]) keysIn++;
    while (ci < goodTimes.length && (goodTimes[ci] ?? Infinity) <= end) ci++;
    const correctSoFar = ci;
    const len = end - start;
    if (len < 500 && i > 1) continue;
    out.push({ t: end / 1000, wpm: wpmFrom(correctSoFar, end), raw: wpmFrom(keysIn, len) });
  }
  return out;
}

/** 100 − coefficient of variation of the per-second raw speed (in %), clamped to 0–100. */
export function consistencyFrom(raws: ReadonlyArray<number>): number {
  if (raws.length === 0) return 0;
  const mean = raws.reduce((a, b) => a + b, 0) / raws.length;
  if (mean <= 0) return 0;
  const variance = raws.reduce((a, b) => a + (b - mean) ** 2, 0) / raws.length;
  const cov = Math.sqrt(variance) / mean;
  return Math.min(100, Math.max(0, 100 - cov * 100));
}

/** `correctChars`: characters right at the end (defaults to the right key presses). */
export function computeStats(
  strokes: ReadonlyArray<Stroke>,
  elapsedMs: number,
  finished: boolean,
  correctChars?: number,
): RaceStats {
  let goodKeys = 0;
  for (const s of strokes) if (s.ok) goodKeys++;
  const correct = correctChars ?? goodKeys;
  const keys = strokes.length;
  const wpm = wpmFrom(correct, elapsedMs);
  const raw = wpmFrom(keys, elapsedMs);
  const acc = accuracyFrom(goodKeys, keys);
  return {
    wpm,
    raw,
    acc,
    score: scoreFrom(wpm, acc),
    correct,
    wrong: keys - goodKeys,
    keys,
    elapsedMs,
    consistency: consistencyFrom(speedSamples(strokes, elapsedMs).map((s) => s.raw)),
    finished,
  };
}

/**
 * Compare two results: higher score wins; tie-break accuracy, then wpm (both as shown on screen,
 * i.e. rounded). Returns > 0 when a wins, < 0 when b wins, 0 for a tie.
 */
export function compareStats(
  a: Pick<RaceStats, 'score' | 'acc' | 'wpm'>,
  b: Pick<RaceStats, 'score' | 'acc' | 'wpm'>,
): number {
  if (a.score !== b.score) return a.score - b.score;
  const acc = Math.round(a.acc) - Math.round(b.acc);
  if (acc !== 0) return acc;
  return Math.round(a.wpm) - Math.round(b.wpm);
}

/** Error times in seconds (for the × markers on the chart). */
export function errorTimes(strokes: ReadonlyArray<Stroke>): number[] {
  return strokes.filter((s) => !s.ok).map((s) => s.t / 1000);
}
