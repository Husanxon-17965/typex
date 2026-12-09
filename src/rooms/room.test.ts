import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../content/rng';
import {
  cleanCodeChars,
  computeResults,
  freeSeats,
  inviteLink,
  isRoomCode,
  joinedAgo,
  laneFill,
  liveOrder,
  makeRoomCode,
  minutesLeft,
  nextHost,
  parseRoom,
  parseRoomInput,
  raceIsOver,
  racers,
  readyState,
  rematchState,
  roomIndexKey,
  seriesAfter,
  telegramShareUrl,
  type Room,
} from './room';

const player = (seat: number, extra: Record<string, unknown> = {}) => ({
  name: `P${seat}`,
  seat,
  joinedAt: 1000 + seat,
  online: true,
  ready: false,
  ...extra,
});

function room(extra: Record<string, unknown> = {}): Room {
  const r = parseRoom('K7P2', {
    createdAt: 0,
    hostUid: 'a',
    settings: { difficulty: 'hard', duration: 60, lang: 'uz' },
    phase: 'lobby',
    raceNo: 0,
    players: { a: player(0), b: player(1) },
    ...extra,
  });
  if (!r) throw new Error('bad room');
  return r;
}

describe('room codes', () => {
  it('makes 4-character codes without look-alike characters', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const c = makeRoomCode(rng);
      expect(isRoomCode(c)).toBe(true);
      expect(c).not.toMatch(/[01OIL]/);
    }
  });
  it('reads a typed code or a pasted link', () => {
    expect(parseRoomInput(' k7p2 ')).toBe('K7P2');
    expect(parseRoomInput('https://x.github.io/typex/#/room/K7P2')).toBe('K7P2');
    expect(parseRoomInput('http://localhost:5173/#/room/k7p2?x=1')).toBe('K7P2');
    expect(parseRoomInput('K0P2')).toBeNull();
    expect(parseRoomInput('K7P')).toBeNull();
    expect(parseRoomInput('…/#/room/K7P2X')).toBeNull();
  });
  it('cleans characters for the code boxes', () => {
    expect(cleanCodeChars('k7-p0 2')).toBe('K7P2');
  });
  it('index key sorts by time', () => {
    expect(roomIndexKey(1733700000000, 'K7P2')).toBe('1733700000000_K7P2');
    expect(roomIndexKey(5, 'ABCD')).toBe('0000000000005_ABCD');
  });
  it('builds invite and Telegram links', () => {
    const link = inviteLink('https://x.io/typex/', 'K7P2');
    expect(link).toBe('https://x.io/typex/#/room/K7P2');
    expect(telegramShareUrl(link, 'Race me')).toBe(
      'https://t.me/share/url?url=https%3A%2F%2Fx.io%2Ftypex%2F%23%2Froom%2FK7P2&text=Race%20me',
    );
  });
});

describe('parseRoom', () => {
  it('returns null for missing or broken rooms', () => {
    expect(parseRoom('K7P2', null)).toBeNull();
    expect(parseRoom('K7P2', { createdAt: 1 })).toBeNull();
  });
  it('reads settings, players by seat and the current results', () => {
    const r = room({
      players: { b: player(2), a: player(0), junk: 5 },
      raceNo: 2,
      results: [
        null,
        [{ uid: 'a', name: 'A', seat: 0, wpm: 90, acc: 99, score: 89, place: 1 }],
        [
          { uid: 'b', name: 'B', seat: 2, wpm: 50, acc: 90, score: 45, place: 2 },
          { uid: 'a', name: 'A', seat: 0, wpm: 70, acc: 95, score: 67, place: 1 },
        ],
      ],
      series: { a: 2 },
    });
    expect(r.settings).toEqual({ difficulty: 'hard', duration: 60, lang: 'uz' });
    expect(r.players.map((p) => p.uid)).toEqual(['a', 'b']);
    expect(r.results.map((x) => x.uid)).toEqual(['a', 'b']);
    expect(r.bestWpm).toEqual({ a: 90, b: 50 });
    expect(r.series).toEqual({ a: 2 });
  });
});

describe('seats, host and ready', () => {
  it('lists free seats; full at 4', () => {
    expect(freeSeats(room())).toEqual([2, 3]);
    const full = room({ players: { a: player(0), b: player(1), c: player(2), d: player(3) } });
    expect(freeSeats(full)).toEqual([]);
  });
  it('hands over only when the host is offline or gone, to the oldest online player', () => {
    expect(nextHost(room())).toBeNull();
    const players = {
      a: player(0, { online: false }),
      b: player(1, { joinedAt: 50 }),
      c: player(2, { joinedAt: 20 }),
      d: player(3, { joinedAt: 10, online: false }),
    };
    expect(nextHost(room({ players }))).toBe('c');
    expect(nextHost(room({ hostUid: 'gone', players: { b: player(1) } }))).toBe('b');
    expect(nextHost(room({ players: { a: player(0, { online: false }) } }))).toBeNull();
  });
  it('everyone online must be ready, and at least two', () => {
    expect(readyState(room()).all).toBe(false);
    const players = { a: player(0, { ready: true }), b: player(1, { ready: true }), c: player(2, { online: false }) };
    expect(readyState(room({ players }))).toEqual({ ready: 2, total: 2, all: true });
    expect(readyState(room({ players: { a: player(0, { ready: true }) } })).all).toBe(false);
  });
  it('rematch needs every online player (one alone is fine)', () => {
    expect(rematchState(room({ players: { a: player(0, { wantsRematch: true }) } })).all).toBe(true);
    expect(rematchState(room({ players: { a: player(0, { wantsRematch: true }), b: player(1) } }))).toEqual({
      ready: 1,
      total: 2,
      all: false,
    });
  });
  it('time left and joined labels', () => {
    expect(minutesLeft(room(), 2 * 60000 + 1)).toBe(58);
    expect(minutesLeft(room(), 99 * 60000)).toBe(0);
    expect(joinedAgo(0, 30000)).toBe('joined just now');
    expect(joinedAgo(0, 125000)).toBe('joined 2 min ago');
  });
});

describe('race', () => {
  const prog = (race: number, correct: number, extra: Record<string, unknown> = {}) => ({
    race,
    correct,
    keys: correct,
    wpm: correct,
    acc: 100,
    ...extra,
  });

  it('racers are the progress entries of this race only', () => {
    const r = room({ raceNo: 3, progress: { a: prog(3, 10), b: prog(2, 99) } });
    expect(racers(r).map((p) => p.uid)).toEqual(['a']);
  });

  it('is over when everyone finished, or after the end + grace', () => {
    const base = { phase: 'running', raceNo: 1, startAt: 1000, endAt: 31000 };
    const r1 = room({ ...base, progress: { a: prog(1, 5, { finishedAt: 9000 }), b: prog(1, 5) } });
    expect(raceIsOver(r1, 20000)).toBe(false);
    expect(raceIsOver(r1, 33499)).toBe(false);
    expect(raceIsOver(r1, 33500)).toBe(true);
    const finals = room({ ...base, progress: { a: prog(1, 5, { final: true }), b: prog(1, 5, { final: true }) } });
    expect(raceIsOver(finals, 31010)).toBe(true);
    const r2 = room({ ...base, progress: { a: prog(1, 5, { finishedAt: 9000 }), b: prog(1, 5, { finishedAt: 9500 }) } });
    expect(raceIsOver(r2, 10000)).toBe(true);
    expect(raceIsOver(room({ ...base, phase: 'results' }), 99999)).toBe(false);
  });

  it('live order: most right characters first', () => {
    const r = room({ raceNo: 1, progress: { a: prog(1, 5), b: prog(1, 9) } });
    expect(liveOrder(racers(r)).map((p) => p.uid)).toEqual(['b', 'a']);
  });

  it('results by score, tie-break accuracy then wpm; equal = same place', () => {
    const r = room({
      raceNo: 1,
      players: { a: player(0), b: player(1), c: player(2), d: player(3) },
      progress: {
        a: prog(1, 0, { wpm: 80, acc: 90 }), // score 72
        b: prog(1, 0, { wpm: 75, acc: 96 }), // score 72, better accuracy
        c: prog(1, 0, { wpm: 100, acc: 50 }), // score 50
        d: prog(1, 0, { wpm: 100, acc: 50 }), // same as c
      },
    });
    const res = computeResults(r);
    expect(res.map((x) => [x.uid, x.place, x.score])).toEqual([
      ['b', 1, 72],
      ['a', 2, 72],
      ['c', 3, 50],
      ['d', 3, 50],
    ]);
    expect(res[0]?.name).toBe('P1');
  });

  it('series: first place wins, shared first both win, alone no win', () => {
    const r = (uid: string, place: number) => ({ uid, name: uid, seat: 0, wpm: 1, acc: 1, score: 1, place });
    expect(seriesAfter({ a: 1 }, [r('a', 1), r('b', 2)])).toEqual({ a: 2 });
    expect(seriesAfter({}, [r('a', 1), r('b', 1)])).toEqual({ a: 1, b: 1 });
    expect(seriesAfter({}, [r('a', 1)])).toEqual({});
  });

  it('lane fill: full bar = 120 wpm over the race', () => {
    expect(laneFill(150, 30, 600)).toBe(0.5);
    expect(laneFill(900, 30, 600)).toBe(1);
    expect(laneFill(10, 30, 20)).toBe(0.5);
  });
});
