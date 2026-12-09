import { accuracyFrom, computeStats, wpmFrom, type RaceStats, type Stroke } from './metrics';
import { timingKey } from './keys';

export type PressResult = 'correct' | 'wrong' | 'finished' | 'ignored';

export interface LiveStats {
  wpm: number;
  acc: number;
  elapsedMs: number;
  timeLeftMs: number;
  progress: number;
}

/**
 * One typing run with stop-on-error: a wrong key counts as a keystroke but does not move the
 * cursor. Time starts with `start()` or the first key. Pure logic: the caller passes timestamps
 * (performance.now() or server-synced time), so it is deterministic in tests.
 *
 * Mutable on purpose: at 150 WPM we get ~12 keys/s and copying arrays on every key is wasteful.
 */
export class TypingSession {
  readonly text: string;
  readonly durationMs: number;
  pos = 0;
  startedAt: number | null = null;
  finishedAt: number | null = null;
  readonly strokes: Stroke[] = [];
  /** t (ms since start) at which each character was typed correctly; index = char index */
  readonly correctTimes: number[] = [];
  /** per-key time to find the key (ms), grouped by timingKey */
  readonly keyTimes = new Map<string, number[]>();
  private lastCorrectAt: number | null = null;

  constructor(text: string, durationMs: number) {
    if (text.length === 0) throw new Error('TypingSession needs a non-empty text');
    this.text = text;
    this.durationMs = durationMs;
  }

  get started(): boolean {
    return this.startedAt !== null;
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

  press(ch: string, now: number): PressResult {
    if (this.isOver(now)) return 'ignored';
    this.start(now);
    const startedAt = this.startedAt ?? now;
    const t = now - startedAt;
    const expected = this.text[this.pos];
    if (ch !== expected) {
      this.strokes.push({ t, ok: false });
      return 'wrong';
    }
    this.strokes.push({ t, ok: true });
    this.correctTimes.push(t);
    if (this.lastCorrectAt !== null && expected !== ' ') {
      const key = timingKey(expected);
      const list = this.keyTimes.get(key);
      const dt = now - this.lastCorrectAt;
      if (list) list.push(dt);
      else this.keyTimes.set(key, [dt]);
    }
    this.lastCorrectAt = now;
    this.pos++;
    if (this.pos >= this.text.length) {
      this.finishedAt = now;
      return 'finished';
    }
    return 'correct';
  }

  /** HUD numbers (refresh every 250 ms). Speed uses at least 1 s so the first keys don't spike. */
  live(now: number): LiveStats {
    const elapsedMs = this.elapsed(now);
    const correct = this.correctTimes.length;
    return {
      wpm: wpmFrom(correct, Math.max(elapsedMs, 1000)),
      acc: accuracyFrom(correct, this.strokes.length),
      elapsedMs,
      timeLeftMs: Math.max(0, this.durationMs - elapsedMs),
      progress: this.pos / this.text.length,
    };
  }

  stats(now: number): RaceStats {
    return computeStats(this.strokes, this.elapsed(now), this.finishedAt !== null);
  }
}
