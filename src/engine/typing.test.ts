import { describe, expect, it } from 'vitest';
import { TypingSession } from './typing';

function typeAll(s: TypingSession, chars: string, start: number, step: number): number {
  let t = start;
  for (const c of chars) {
    s.press(c, t);
    t += step;
  }
  return t;
}

describe('TypingSession (stop-on-error)', () => {
  it('advances on correct keys', () => {
    const s = new TypingSession('abc', 60000);
    expect(s.press('a', 1000)).toBe('correct');
    expect(s.pos).toBe(1);
    expect(s.started).toBe(true);
    expect(s.startedAt).toBe(1000);
  });

  it('a wrong key counts but does not move the cursor', () => {
    const s = new TypingSession('abc', 60000);
    s.press('a', 0);
    expect(s.press('x', 100)).toBe('wrong');
    expect(s.pos).toBe(1);
    expect(s.press('x', 200)).toBe('wrong');
    expect(s.press('b', 300)).toBe('correct');
    expect(s.pos).toBe(2);
    expect(s.strokes).toHaveLength(4);
    const st = s.stats(300);
    expect(st.correct).toBe(2);
    expect(st.wrong).toBe(2);
    expect(st.acc).toBe(50);
  });

  it('is case sensitive', () => {
    const s = new TypingSession('Ab', 60000);
    expect(s.press('a', 0)).toBe('wrong');
    expect(s.press('A', 10)).toBe('correct');
  });

  it('finishes at the end of the text and stops counting', () => {
    const s = new TypingSession('hi', 60000);
    s.press('h', 0);
    expect(s.press('i', 500)).toBe('finished');
    expect(s.finishedAt).toBe(500);
    expect(s.isOver(600)).toBe(true);
    expect(s.press('x', 700)).toBe('ignored');
    expect(s.elapsed(10_000)).toBe(500);
  });

  it('ends when time is up', () => {
    const s = new TypingSession('a'.repeat(100), 15000);
    s.press('a', 1000);
    expect(s.isOver(15999)).toBe(false);
    expect(s.isOver(16000)).toBe(true);
    expect(s.press('a', 16000)).toBe('ignored');
    expect(s.elapsed(99_999)).toBe(15000);
    expect(s.live(99_999).timeLeftMs).toBe(0);
  });

  it('can be started explicitly (shared races start at startAt)', () => {
    const s = new TypingSession('abc', 30000);
    s.start(5000);
    expect(s.elapsed(6000)).toBe(1000);
    s.press('a', 7000);
    expect(s.startedAt).toBe(5000);
    expect(s.correctTimes).toEqual([2000]);
  });

  it('measures per-key time from the previous correct key (incl. mistakes), skipping spaces', () => {
    const s = new TypingSession('ab ab ab', 60000);
    s.press('a', 0);
    s.press('b', 300);
    s.press(' ', 400);
    s.press('a', 500);
    s.press('x', 600); // wrong: still looking for b
    s.press('b', 900);
    expect(s.keyTimes.get('b')).toEqual([300, 400]);
    expect(s.keyTimes.get('a')).toEqual([100]);
    expect(s.keyTimes.has(' ')).toBe(false);
  });

  it('groups capitals with their key', () => {
    const s = new TypingSession('aPp', 60000);
    typeAll(s, 'aPp', 0, 200);
    expect(s.keyTimes.get('p')).toEqual([200, 200]);
  });

  it('live stats: wpm, accuracy and time left', () => {
    const s = new TypingSession('a'.repeat(1000), 60000);
    const end = typeAll(s, 'a'.repeat(100), 0, 120); // 100 chars in 12 s
    const live = s.live(end - 120);
    expect(live.wpm).toBeCloseTo(100 / 5 / ((end - 120) / 60000));
    expect(live.acc).toBe(100);
    expect(live.timeLeftMs).toBe(60000 - (end - 120));
  });

  it('live wpm uses at least one second so the first key does not spike', () => {
    const s = new TypingSession('abc', 60000);
    s.press('a', 0);
    expect(s.live(10).wpm).toBe(12);
  });
});
