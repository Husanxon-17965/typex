import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../content/rng';
import {
  addDuel,
  applyDraw,
  canDraw,
  championPath,
  closeRound1,
  createCup,
  currentRound,
  drawLockReason,
  editDuel,
  liveMatch,
  markLive,
  matchLabel,
  matchShort,
  nextFreeSlot,
  nextQueued,
  parseCup,
  proposeDraw,
  recordResult,
  removeDuel,
  roadFrom,
  roundMatches,
  roundName,
  roundProgress,
  serializeCup,
  unmarkLive,
  winnersOf,
  type Cup,
  type CupSize,
  type Pairing,
} from './bracket';

function cup(size: CupSize = 8, pairing: Pairing = 'draw'): Cup {
  return createCup({ id: 'c1', name: 'DAY X Cup #1', size, difficulty: 'average', duration: 60, lang: 'en', pairing, createdAt: 1 });
}

function add(c: Cup, a: string, b: string): Cup {
  const r = addDuel(c, a, b);
  if ('error' in r) throw new Error(r.error);
  return r.cup;
}

/** Play a queued/live duel: `aWins` decides. */
function play(c: Cup, id: string, aWins: boolean, now = 100): Cup {
  const live = markLive(c, id);
  return recordResult(
    live,
    id,
    {
      scoreA: aWins ? 80 : 60,
      scoreB: aWins ? 60 : 80,
      statsA: { wpm: 80, acc: 95 },
      statsB: { wpm: 60, acc: 95 },
      winner: aWins ? 'a' : 'b',
    },
    now,
  );
}

describe('names', () => {
  it('round names by players left', () => {
    expect(roundName(16, 1)).toBe('Round of 16');
    expect(roundName(8, 1)).toBe('Quarter-final');
    expect(roundName(8, 2)).toBe('Semi-final');
    expect(roundName(8, 3)).toBe('Final');
    expect(roundName(4, 1)).toBe('Semi-final');
    expect(matchLabel(8, { round: 1, slot: 3 })).toBe('Quarter-final 4');
    expect(matchLabel(8, { round: 3, slot: 0 })).toBe('Final');
    expect(matchShort(8, { round: 1, slot: 2 })).toBe('QF 3');
    expect(roadFrom(8, 1)).toEqual(['Quarter', 'Semi', 'Final']);
    expect(roadFrom(16, 3)).toEqual(['Semi', 'Final']);
  });
});

describe('create + add as you go', () => {
  it('creates all rounds with empty slots', () => {
    const c = cup(8);
    expect(roundMatches(c, 1)).toHaveLength(4);
    expect(roundMatches(c, 2)).toHaveLength(2);
    expect(roundMatches(c, 3)).toHaveLength(1);
    expect(roundMatches(cup(16), 1)).toHaveLength(8);
  });

  it('a pair takes the first empty round-1 slot', () => {
    let c = cup(4);
    c = add(c, 'Aziz', 'Malika');
    expect(roundMatches(c, 1)[0]).toMatchObject({ a: 'Aziz', b: 'Malika', status: 'queued' });
    expect(nextFreeSlot(c)?.id).toBe('r1m2');
    c = add(c, ' Timur ', 'Jasur');
    expect(roundMatches(c, 1)[1]?.a).toBe('Timur');
    expect(addDuel(c, 'X', 'Y')).toEqual({ error: 'full' });
  });

  it('checks names', () => {
    const c = add(cup(8), 'Aziz', 'Malika');
    expect(addDuel(c, '', 'B')).toEqual({ error: 'names' });
    expect(addDuel(c, 'Sam', 'sam')).toEqual({ error: 'same' });
    expect(addDuel(c, 'aziz', 'Nigora')).toEqual({ error: 'taken' });
  });

  it('queued duels can be edited or removed', () => {
    let c = add(cup(8), 'Aziz', 'Malika');
    const edited = editDuel(c, 'r1m1', 'Aziz', 'Malika K');
    if ('error' in edited) throw new Error();
    expect(edited.matches.r1m1?.b).toBe('Malika K');
    c = removeDuel(edited, 'r1m1');
    expect(c.matches.r1m1?.status).toBe('empty');
    expect(c.matches.r1m1?.a).toBeNull();
  });
});

describe('live + results', () => {
  it('only one duel live at a time; stop puts it back in the queue', () => {
    let c = add(add(cup(8), 'A1', 'B1'), 'A2', 'B2');
    c = markLive(c, 'r1m1');
    expect(liveMatch(c)?.id).toBe('r1m1');
    expect(markLive(c, 'r1m2').matches.r1m2?.status).toBe('queued');
    expect(nextQueued(c)?.id).toBe('r1m2');
    c = unmarkLive(c, 'r1m1');
    expect(c.matches.r1m1?.status).toBe('queued');
  });

  it('a tie keeps the duel on the laptops for a rematch', () => {
    let c = markLive(add(cup(8), 'A1', 'B1'), 'r1m1');
    c = recordResult(c, 'r1m1', { scoreA: 70, scoreB: 70, statsA: { wpm: 1, acc: 1 }, statsB: { wpm: 1, acc: 1 }, winner: null }, 5);
    expect(c.matches.r1m1).toMatchObject({ status: 'live', winner: null, scoreA: 70 });
  });
});

describe('draw mode: an 8-player cup, players added two at a time', () => {
  it('plays start to finish', () => {
    const rng = mulberry32(42);
    let c = cup(8, 'draw');
    // first pair arrives and plays before the others even come
    c = add(c, 'Aziz', 'Malika');
    c = play(c, 'r1m1', true);
    expect(canDraw(c, 2)).toBe(false);
    expect(drawLockReason(c, 2)).toBe('unlocks when round 1 is full or closed');
    c = add(c, 'Jasur', 'Timur');
    c = play(c, 'r1m2', false);
    c = add(c, 'Dilnoza', 'Kamola');
    c = add(c, 'Sardor', 'Nigora');
    expect(drawLockReason(c, 2)).toBe('unlocks after QF 3 + 4');
    expect(roundProgress(c)).toEqual({ round: 1, played: 2, total: 4 });
    c = play(c, 'r1m3', true);
    c = play(c, 'r1m4', true);
    expect(winnersOf(c, 1)).toEqual(['Aziz', 'Timur', 'Dilnoza', 'Sardor']);
    expect(currentRound(c)).toBe(2);

    // semi-final draw
    expect(canDraw(c, 2)).toBe(true);
    const pairs = proposeDraw(c, 2, rng);
    expect(pairs).toHaveLength(2);
    expect(pairs.flat().sort()).toEqual(['Aziz', 'Dilnoza', 'Sardor', 'Timur']);
    c = applyDraw(c, 2, pairs);
    expect(canDraw(c, 2)).toBe(false);
    expect(roundMatches(c, 2).every((m) => m.status === 'queued')).toBe(true);
    c = play(c, 'r2m1', true);
    c = play(c, 'r2m2', true);

    // final draw (two winners, still a "draw")
    expect(canDraw(c, 3)).toBe(true);
    c = applyDraw(c, 3, proposeDraw(c, 3, rng));
    const final = roundMatches(c, 3)[0];
    expect(final?.status).toBe('queued');
    c = play(c, 'r3m1', true);
    expect(c.status).toBe('done');
    expect(c.champion).toBe(final?.a);

    const path = championPath(c, c.champion ?? '');
    expect(path.map((p) => p.roundName)).toEqual(['Quarter-final', 'Semi-final', 'Final']);
    expect(path[2]).toMatchObject({ opponent: final?.b, score: 80, oppScore: 60 });
  });
});

describe('fast mode', () => {
  it('pairs two winners as soon as both are free', () => {
    let c = cup(8, 'fast');
    c = add(add(add(add(c, 'A1', 'B1'), 'A2', 'B2'), 'A3', 'B3'), 'A4', 'B4');
    c = play(c, 'r1m1', true);
    expect(roundMatches(c, 2)[0]?.status).toBe('empty');
    c = play(c, 'r1m3', false);
    expect(roundMatches(c, 2)[0]).toMatchObject({ a: 'A1', b: 'B3', status: 'queued' });
    // a semi can be played before the other quarter-finals
    c = play(c, 'r2m1', true);
    c = play(c, 'r1m2', true);
    c = play(c, 'r1m4', true);
    expect(roundMatches(c, 2)[1]).toMatchObject({ a: 'A2', b: 'A4', status: 'queued' });
    c = play(c, 'r2m2', false);
    expect(roundMatches(c, 3)[0]).toMatchObject({ a: 'A1', b: 'A4' });
    c = play(c, 'r3m1', false);
    expect(c.champion).toBe('A4');
  });
});

describe('not enough players: close round 1, byes', () => {
  it('3 duels in an 8-cup: one semi-final gets a free pass (draw mode)', () => {
    let c = cup(8, 'draw');
    c = add(add(add(c, 'A1', 'B1'), 'A2', 'B2'), 'A3', 'B3');
    c = closeRound1(c);
    expect(c.round1Closed).toBe(true);
    expect(roundMatches(c, 1)).toHaveLength(3);
    expect(nextFreeSlot(c)).toBeNull();
    c = play(play(play(c, 'r1m1', true), 'r1m2', true), 'r1m3', true);
    const pairs = proposeDraw(c, 2, mulberry32(1));
    expect(pairs).toHaveLength(2);
    expect(pairs[1]?.[1]).toBeNull();
    c = applyDraw(c, 2, pairs);
    const semis = roundMatches(c, 2);
    expect(semis.map((m) => m.status)).toEqual(['queued', 'bye']);
    c = play(c, semis[0]?.id ?? '', true);
    // the semis are complete (one played, one bye): the final is drawn next
    expect(canDraw(c, 3)).toBe(true);
    const path = (() => {
      const byeName = semis[1]?.a ?? '';
      let d = applyDraw(c, 3, proposeDraw(c, 3, mulberry32(2)));
      const f = roundMatches(d, 3)[0];
      d = play(d, f?.id ?? '', f?.a === byeName);
      return championPath(d, byeName);
    })();
    expect(path[1]).toMatchObject({ roundName: 'Semi-final', opponent: null });
  });

  it('only one duel in round 1: its winner is the champion', () => {
    let c = add(cup(4), 'A1', 'B1');
    c = closeRound1(c);
    c = play(c, 'r1m1', false);
    expect(c.champion).toBe('B1');
    expect(roundMatches(c, 2)).toHaveLength(0);
  });

  it('fast mode gives the last free winner a bye when the round is done', () => {
    let c = cup(8, 'fast');
    c = add(add(add(c, 'A1', 'B1'), 'A2', 'B2'), 'A3', 'B3');
    c = closeRound1(c);
    c = play(play(play(c, 'r1m1', true), 'r1m2', true), 'r1m3', true);
    const semis = roundMatches(c, 2);
    expect(semis.map((m) => m.status)).toEqual(['queued', 'bye']);
    expect(semis[1]?.a).toBe('A3');
  });

  it('closing an empty round does nothing', () => {
    const c = cup(8);
    expect(closeRound1(c)).toBe(c);
  });
});

describe('storage', () => {
  it('round-trips through serialize + parse', () => {
    let c = add(cup(8), 'Aziz', 'Malika');
    c = play(c, 'r1m1', true);
    const raw = JSON.parse(JSON.stringify(serializeCup(c))) as unknown;
    expect(parseCup('c1', raw)).toEqual(c);
    expect(parseCup('c1', null)).toBeNull();
    expect(parseCup('c1', { size: 5, matches: {} })).toBeNull();
  });
});
