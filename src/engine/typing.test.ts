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

describe('TypingSession (free cursor, Monkeytype style)', () => {
  it('advances on correct keys', () => {
    const s = new TypingSession('abc', 60000);
    expect(s.press('a', 1000)).toBe('correct');
    expect(s.pos).toBe(1);
    expect(s.started).toBe(true);
    expect(s.startedAt).toBe(1000);
  });

  it('a wrong letter is marked and the cursor moves on', () => {
    const s = new TypingSession('abc', 60000);
    s.press('a', 0);
    expect(s.press('x', 100)).toBe('wrong');
    expect(s.pos).toBe(2);
    expect(s.wrongPositions()).toEqual([1]);
    expect(s.press('c', 200)).toBe('finished');
    const st = s.stats(200);
    expect(st.correct).toBe(2);
    expect(st.wrong).toBe(1);
    expect(st.keys).toBe(3);
    expect(st.acc).toBeCloseTo(200 / 3);
  });

  it('Backspace fixes a mistake; accuracy keeps the wrong press', () => {
    const s = new TypingSession('abcd', 60000);
    s.press('a', 0);
    s.press('x', 100);
    expect(s.backspace(150)).toBe(true);
    expect(s.pos).toBe(1);
    expect(s.wrongPositions()).toEqual([]);
    expect(s.press('b', 200)).toBe('correct');
    expect(s.correct).toBe(2);
    expect(s.correctTimes).toEqual([0, 200]);
    const st = s.stats(200);
    expect(st.keys).toBe(3);
    expect(st.wrong).toBe(1);
  });

  it('Backspace over a right letter removes it from the count', () => {
    const s = new TypingSession('abcd', 60000);
    s.press('a', 0);
    s.press('b', 100);
    s.backspace(150);
    expect(s.correct).toBe(1);
    expect(s.correctTimes).toEqual([0]);
    expect(s.backspace(160)).toBe(true);
    expect(s.backspace(170)).toBe(false); // nothing left
  });

  it('a letter where a space belongs does not move the cursor', () => {
    const s = new TypingSession('ab cd', 60000);
    s.press('a', 0);
    s.press('b', 10);
    expect(s.press('x', 20)).toBe('blocked');
    expect(s.pos).toBe(2);
    expect(s.wrongPositions()).toEqual([]);
    expect(s.strokes).toHaveLength(3);
    expect(s.press(' ', 30)).toBe('correct');
    expect(s.press('c', 40)).toBe('correct');
  });

  it('Space inside a word jumps to the next word, skipped letters count as wrong', () => {
    const s = new TypingSession('abc de', 60000);
    s.press('a', 0);
    expect(s.press(' ', 10)).toBe('wrong');
    expect(s.pos).toBe(4);
    expect(s.wrongPositions()).toEqual([1, 2]);
    expect(s.correct).toBe(2); // a + the space
    expect(s.press('d', 20)).toBe('correct');
  });

  it('Space at the start of a word is ignored (counted as a wrong press)', () => {
    const s = new TypingSession('ab cd', 60000);
    expect(s.press(' ', 0)).toBe('blocked');
    expect(s.pos).toBe(0);
    s.press('a', 10);
    s.press('b', 20);
    s.press(' ', 30);
    expect(s.press(' ', 40)).toBe('blocked');
    expect(s.pos).toBe(3);
  });

  it('Space skipping the last word finishes the run', () => {
    const s = new TypingSession('ab cd', 60000);
    for (const c of 'ab c') s.press(c, 0);
    expect(s.press(' ', 50)).toBe('finished');
    expect(s.wrongPositions()).toEqual([4]);
  });

  it('a fully right word locks; a word with a mistake can be reopened', () => {
    const s = new TypingSession('ab cd ef', 60000);
    for (const c of 'ab ') s.press(c, 0);
    expect(s.backspace(10)).toBe(false); // "ab " is locked
    s.press('c', 20);
    s.press('x', 30); // cd -> cx
    s.press(' ', 40);
    expect(s.pos).toBe(6);
    expect(s.backspace(50)).toBe(true); // back over the space into "cx"
    expect(s.backspace(60)).toBe(true);
    expect(s.wrongPositions()).toEqual([]);
    s.press('d', 70);
    s.press(' ', 80);
    expect(s.backspace(90)).toBe(false); // now "cd " is right and locked
  });

  it('Ctrl+Backspace deletes back to the start of the word', () => {
    const s = new TypingSession('ab cdef', 60000);
    for (const c of 'ab cdx') s.press(c, 0);
    expect(s.backspace(10, true)).toBe(true);
    expect(s.pos).toBe(3);
    expect(s.correct).toBe(3);
    expect(s.backspace(20, true)).toBe(false);
  });

  it('a wrong last letter still finishes the run', () => {
    const s = new TypingSession('ab', 60000);
    s.press('a', 0);
    expect(s.press('x', 10)).toBe('finished');
    expect(s.stats(10).correct).toBe(1);
  });

  it('no Backspace after the run is over', () => {
    const s = new TypingSession('a'.repeat(10), 1000);
    s.press('x', 0);
    expect(s.backspace(2000)).toBe(false);
  });

  it('is case sensitive', () => {
    const s = new TypingSession('Abc', 60000);
    expect(s.press('a', 0)).toBe('wrong');
    s.backspace(5);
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
    s.press('x', 600); // wrong letter for b
    s.backspace(700);
    s.press('b', 900); // fixed: b took 400 ms since the last right key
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
