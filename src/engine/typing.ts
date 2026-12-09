import { accuracyFrom, computeStats, wpmFrom, type RaceStats, type Stroke } from './metrics';
import { timingKey } from './keys';

export type PressResult = 'correct' | 'wrong' | 'blocked' | 'finished' | 'ignored';

export interface LiveStats {
  wpm: number;
  acc: number;
  elapsedMs: number;
  timeLeftMs: number;
  progress: number;
}

const UNTYPED = 0;
const RIGHT = 1;
const WRONG = 2;

/**
 * One typing run, Monkeytype style:
 * - a wrong letter is marked red and the cursor moves on; Backspace goes back to fix it,
 * - Space inside a word jumps to the next word (the skipped letters count as wrong),
 * - a letter where a space belongs does NOT move the cursor ("blocked"), so the text never shifts,
 * - you can only go back into an earlier word if it still has a mistake (correct words lock).
 *
 * WPM counts only letters that are right at the end, so leaving mistakes costs speed.
 * Accuracy counts every key press. Time starts with `start()` or the first key. Pure logic: the
 * caller passes timestamps, so it is deterministic in tests.
 *
 * Mutable on purpose: at 150 WPM we get ~12 keys/s and copying arrays on every key is wasteful.
 */
export class TypingSession {
  readonly text: string;
  readonly durationMs: number;
  /** cursor: characters typed so far (right or wrong) */
  pos = 0;
  startedAt: number | null = null;
  finishedAt: number | null = null;
  readonly strokes: Stroke[] = [];
  /**
   * t (ms since start) at which the currently-right characters were typed, sorted.
   * length === number of right characters now (Backspace over a right letter removes one).
   */
  readonly correctTimes: number[] = [];
  /** per-key time to find the key (ms), grouped by timingKey */
  readonly keyTimes = new Map<string, number[]>();
  private readonly marks: Uint8Array;
  /** Backspace cannot go below this (start of the first word that is not locked). */
  private lock = 0;
  /** wrong marks in [lock, pos) */
  private openWrong = 0;
  private lastCorrectAt: number | null = null;

  constructor(text: string, durationMs: number) {
    if (text.length === 0) throw new Error('TypingSession needs a non-empty text');
    this.text = text;
    this.durationMs = durationMs;
    this.marks = new Uint8Array(text.length);
  }

  get started(): boolean {
    return this.startedAt !== null;
  }

  /** Characters that are right now. */
  get correct(): number {
    return this.correctTimes.length;
  }

  /** Key presses that were right. */
  get goodKeys(): number {
    let n = 0;
    for (const s of this.strokes) if (s.ok) n++;
    return n;
  }

  start(now: number): void {
    if (this.startedAt === null) this.startedAt = now;
  }

  /** Time is up or the whole text was typed. */
  isOver(now: number): boolean {
    if (this.finishedAt !== null) return true;
    return this.startedAt !== null && now - this.startedAt >= this.durationMs;
  }

  /** The time the run ended (finish time, or start + duration), or null while running. */
  endTime(now: number): number | null {
    if (this.finishedAt !== null) return this.finishedAt;
    if (this.startedAt !== null && now - this.startedAt >= this.durationMs) return this.startedAt + this.durationMs;
    return null;
  }

  elapsed(now: number): number {
    if (this.startedAt === null) return 0;
    const end = this.endTime(now) ?? now;
    return Math.max(0, Math.min(this.durationMs, end - this.startedAt));
  }

  /** Is the character at `i` (before the cursor) wrong? */
  isWrong(i: number): boolean {
    return i < this.pos && this.marks[i] === WRONG;
  }

  /** Positions before the cursor that are wrong, ascending. */
  wrongPositions(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.pos; i++) if (this.marks[i] === WRONG) out.push(i);
    return out;
  }

  private mark(i: number, m: number, t: number): void {
    this.marks[i] = m;
    if (m === RIGHT) this.correctTimes.push(t);
    else if (m === WRONG) this.openWrong++;
  }

  private unmark(i: number): void {
    const m = this.marks[i];
    this.marks[i] = UNTYPED;
    if (m === RIGHT) this.correctTimes.pop();
    else if (m === WRONG) this.openWrong--;
  }

  /** After a word ends with a space: lock it when the whole open part is right. */
  private maybeLock(): void {
    if (this.openWrong === 0) this.lock = this.pos;
  }

  /** `r`, or 'finished' when the cursor reached the end of the text. */
  private moved(now: number, r: PressResult): PressResult {
    if (this.pos < this.text.length) return r;
    this.finishedAt = now;
    return 'finished';
  }

  press(ch: string, now: number): PressResult {
    if (this.isOver(now)) return 'ignored';
    this.start(now);
    const startedAt = this.startedAt ?? now;
    const t = now - startedAt;
    const expected = this.text[this.pos];

    // A letter where a space belongs: stay put, so the rest of the text does not shift.
    if (expected === ' ' && ch !== ' ') {
      this.strokes.push({ t, ok: false });
      return 'blocked';
    }

    // Space inside a word: skip to the next word, the rest of this word counts as wrong.
    if (ch === ' ' && expected !== ' ') {
      const wordStart = this.pos === 0 || this.text[this.pos - 1] === ' ';
      this.strokes.push({ t, ok: false });
      if (wordStart) return 'blocked'; // nothing typed in this word yet
      while (this.pos < this.text.length && this.text[this.pos] !== ' ') {
        this.mark(this.pos, WRONG, t);
        this.pos++;
      }
      if (this.pos < this.text.length) {
        this.mark(this.pos, RIGHT, t); // the space itself
        this.pos++;
      }
      return this.moved(now, 'wrong');
    }

    if (ch !== expected) {
      this.strokes.push({ t, ok: false });
      this.mark(this.pos, WRONG, t);
      this.pos++;
      return this.moved(now, 'wrong');
    }

    this.strokes.push({ t, ok: true });
    this.mark(this.pos, RIGHT, t);
    if (this.lastCorrectAt !== null && expected !== ' ') {
      const key = timingKey(expected);
      const list = this.keyTimes.get(key);
      const dt = now - this.lastCorrectAt;
      if (list) list.push(dt);
      else this.keyTimes.set(key, [dt]);
    }
    this.lastCorrectAt = now;
    this.pos++;
    if (expected === ' ') this.maybeLock();
    return this.moved(now, 'correct');
  }

  /**
   * Backspace: one character back, or (word = true, Ctrl+Backspace) back to the start of the word.
   * Never into a locked (fully right) word. Returns false when nothing changed.
   */
  backspace(now: number, word = false): boolean {
    if (this.isOver(now) || this.pos <= this.lock) return false;
    if (!word) {
      this.pos--;
      this.unmark(this.pos);
      return true;
    }
    // skip trailing spaces, then the word
    while (this.pos > this.lock && this.text[this.pos - 1] === ' ') {
      this.pos--;
      this.unmark(this.pos);
    }
    while (this.pos > this.lock && this.text[this.pos - 1] !== ' ') {
      this.pos--;
      this.unmark(this.pos);
    }
    return true;
  }

  /** HUD numbers (refresh every 250 ms). Speed uses at least 1 s so the first keys don't spike. */
  live(now: number): LiveStats {
    const elapsedMs = this.elapsed(now);
    return {
      wpm: wpmFrom(this.correct, Math.max(elapsedMs, 1000)),
      acc: accuracyFrom(this.goodKeys, this.strokes.length),
      elapsedMs,
      timeLeftMs: Math.max(0, this.durationMs - elapsedMs),
      progress: this.pos / this.text.length,
    };
  }

  stats(now: number): RaceStats {
    return computeStats(this.strokes, this.elapsed(now), this.finishedAt !== null, this.correct);
  }
}
