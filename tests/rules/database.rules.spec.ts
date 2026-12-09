// Security rules tests. Run with `npm run test:rules` (starts the database emulator for the run).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const TS = { '.sv': 'timestamp' } as const;
const HOUR = 3_600_000;
const CODE = 'DX-4821';

let env: RulesTestEnvironment;

function hostPort(): { host: string; port: number } {
  const raw = process.env.FIREBASE_DATABASE_EMULATOR_HOST ?? '127.0.0.1:9000';
  const [host, port] = raw.split(':');
  return { host: host ?? '127.0.0.1', port: Number(port ?? 9000) };
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-typex-rules',
    database: {
      ...hostPort(),
      rules: readFileSync(fileURLToPath(new URL('../../database.rules.json', import.meta.url)), 'utf8'),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

/** Seed data with rules off. */
async function seed(path: string, value: unknown): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.database().ref(path).set(value);
  });
}

const db = (uid: string) => env.authenticatedContext(uid).database();
const anon = () => env.unauthenticatedContext().database();

beforeEach(async () => {
  await env.clearDatabase();
  await seed('admins/boss', true);
  await seed('config/cup', { code: CODE, cupId: 'cup1', updatedAt: 1 });
  await seed(`cupCodes/${CODE}`, { cupId: 'cup1', createdAt: 1 });
});

describe('admins', () => {
  it('a user reads only their own entry and nobody writes', async () => {
    await assertSucceeds(db('boss').ref('admins/boss').get());
    await assertFails(db('eve').ref('admins/boss').get());
    await assertFails(db('eve').ref('admins/eve').set(true));
    await assertFails(db('boss').ref('admins/eve').set(true));
  });
});

describe('config', () => {
  it('only admins read and write it (the cup code stays secret)', async () => {
    await assertFails(db('eve').ref('config/cup').get());
    await assertFails(anon().ref('config/cup').get());
    await assertFails(db('eve').ref('config/cup/code').set('DX-0000'));
    await assertSucceeds(db('boss').ref('config/cup').get());
    await assertSucceeds(db('boss').ref('config/cup').set({ code: 'DX-1111', cupId: 'cup2', updatedAt: 2 }));
  });
  it('validates its shape', async () => {
    await assertFails(db('boss').ref('config/cup').set({ code: 'DX-1111' }));
    await assertFails(db('boss').ref('config/other').set(1));
    await assertSucceeds(db('boss').ref('config/testDuelAt').set(5));
    await assertFails(db('eve').ref('config/testDuelAt').set(5));
  });
});

describe('theme', () => {
  it('anyone reads it, even signed out (the REST poll)', async () => {
    await seed('theme', 'classic');
    await assertSucceeds(anon().ref('theme').get());
    await assertSucceeds(db('eve').ref('theme').get());
  });
  it('only admins set it, and only to a known theme', async () => {
    await assertFails(db('eve').ref('theme').set('brand'));
    await assertFails(anon().ref('theme').set('brand'));
    await assertSucceeds(db('boss').ref('theme').set('brand'));
    await assertSucceeds(db('boss').ref('theme').set('classic'));
    await assertFails(db('boss').ref('theme').set('pink'));
    await assertFails(db('boss').ref('theme').set(1));
  });
});

describe('cupCodes', () => {
  it('can be read by exact code but not listed', async () => {
    await assertSucceeds(db('eve').ref(`cupCodes/${CODE}`).get());
    await assertFails(db('eve').ref('cupCodes').get());
    await assertFails(anon().ref(`cupCodes/${CODE}`).get());
  });
  it('only admins create codes', async () => {
    await assertFails(db('eve').ref('cupCodes/DX-9999').set({ cupId: 'x', createdAt: 1 }));
    await assertSucceeds(db('boss').ref('cupCodes/DX-9999').set({ cupId: 'x', createdAt: 1 }));
  });
  it('a device claims a seat under an existing code, for itself only', async () => {
    await assertSucceeds(db('lap1').ref(`cupCodes/${CODE}/claims/lap1`).set('A'));
    await assertFails(db('lap1').ref(`cupCodes/${CODE}/claims/lap2`).set('A'));
    await assertFails(db('lap1').ref('cupCodes/DX-0000/claims/lap1').set('A'));
    await assertFails(db('lap1').ref(`cupCodes/${CODE}/claims/lap1`).set('C'));
  });
});

describe('stations', () => {
  const station = (uid: string) => ({ uid, deviceLabel: 'Chrome on Windows', joinedAt: 1, online: true, lastSeen: 1 });

  it('a device with a claim under the current code takes a free seat', async () => {
    await seed(`cupCodes/${CODE}/claims/lap1`, 'A');
    await assertSucceeds(db('lap1').ref('stations/A').set(station('lap1')));
    await assertSucceeds(db('eve').ref('stations').get());
  });
  it('fails without a claim, with a claim for the other seat, or under an old code', async () => {
    await assertFails(db('lap1').ref('stations/A').set(station('lap1')));
    await seed(`cupCodes/${CODE}/claims/lap1`, 'B');
    await assertFails(db('lap1').ref('stations/A').set(station('lap1')));
    await seed('cupCodes/DX-OLD1', { cupId: 'old', createdAt: 1, claims: { lap2: 'A' } });
    await assertFails(db('lap2').ref('stations/A').set(station('lap2')));
  });
  it('a taken seat cannot be stolen, but its owner updates and leaves it', async () => {
    await seed('stations/A', station('lap1'));
    await seed(`cupCodes/${CODE}/claims/lap1`, 'A');
    await seed(`cupCodes/${CODE}/claims/lap2`, 'A');
    await assertFails(db('lap2').ref('stations/A').set(station('lap2')));
    await assertFails(db('lap2').ref('stations/A').remove());
    await assertSucceeds(db('lap1').ref('stations/A').update({ online: false, lastSeen: TS, ping: 40 }));
    await assertSucceeds(db('lap1').ref('stations/A').remove());
  });
  it('admin may write and remove any seat; only A and B exist; fields are checked', async () => {
    await seed('stations/B', station('lap1'));
    await assertSucceeds(db('boss').ref('stations/B/identifyAt').set(5));
    await assertSucceeds(db('boss').ref('stations/B').remove());
    await seed(`cupCodes/${CODE}/claims/lap1`, 'A');
    await assertFails(db('boss').ref('stations/C').set(station('lap1')));
    await assertFails(db('lap1').ref('stations/A').set({ ...station('lap1'), hack: 1 }));
  });
});

describe('live', () => {
  const progress = { correct: 10, keys: 12, goodKeys: 10, wpm: 50, acc: 95 };
  beforeEach(async () => {
    await seed('stations/A', { uid: 'lap1', online: true });
    await seed('stations/B', { uid: 'lap2', online: true });
  });
  it('everyone signed in reads; only admin writes the duel', async () => {
    await assertSucceeds(db('eve').ref('live').get());
    await assertFails(anon().ref('live').get());
    await assertFails(db('lap1').ref('live/phase').set('running'));
    await assertSucceeds(db('boss').ref('live').set({ phase: 'ready', mode: 'test' }));
  });
  it('a station writes only its own progress', async () => {
    await assertSucceeds(db('lap1').ref('live/progress/A').set(progress));
    await assertSucceeds(db('lap1').ref('live/progress/A').set({ ...progress, race: 3, pos: 11, finishedAt: 9, final: true }));
    await assertFails(db('lap1').ref('live/progress/B').set(progress));
    await assertFails(db('eve').ref('live/progress/A').set(progress));
    await assertFails(db('lap1').ref('live/progress/A').set({ ...progress, acc: 140 }));
  });
});

describe('cups', () => {
  it('readable when signed in, writable by admin', async () => {
    await assertSucceeds(db('eve').ref('cups').get());
    await assertFails(db('eve').ref('cups/c1/name').set('Hack'));
    await assertSucceeds(db('boss').ref('cups/c1').set({ name: 'DAY X Cup', size: 8 }));
  });
});

describe('presence', () => {
  it('players write their own entry; admin entry is admin only', async () => {
    await assertSucceeds(db('p1').ref('presence/players/p1').set({ online: true, lastSeen: TS, name: 'Ali' }));
    await assertFails(db('p1').ref('presence/players/p2').set({ online: true, lastSeen: TS }));
    await assertFails(db('p1').ref('presence/players/p1').set({ online: true, lastSeen: TS, name: 'x'.repeat(25) }));
    await assertFails(db('p1').ref('presence/admin').set({ online: true, lastSeen: TS }));
    await assertSucceeds(db('boss').ref('presence/admin').set({ online: true, lastSeen: TS }));
    await assertSucceeds(db('p1').ref('presence').get());
    await assertFails(db('p1').ref('presence/other').set(1));
  });
});

describe('clock probes', () => {
  it('only a server timestamp + nonce, only in your own slot', async () => {
    await assertSucceeds(db('p1').ref('clock/p1').set({ t: TS, n: 'abc' }));
    await assertSucceeds(db('p1').ref('clock/p1').get());
    await assertFails(db('p1').ref('clock/p1').set({ t: 12345, n: 'abc' }));
    await assertFails(db('p1').ref('clock/p1').set(TS));
    await assertFails(db('p1').ref('clock/p2').set({ t: TS, n: 'abc' }));
    await assertFails(db('p2').ref('clock/p1').get());
  });
});

describe('rooms', () => {
  const settings = { difficulty: 'average', duration: 30, lang: 'en' };
  const player = (name: string, seat: number) => ({ name, seat, joinedAt: 1, online: true, ready: false });
  const room = (host: string) => ({
    createdAt: Date.now(),
    hostUid: host,
    settings,
    phase: 'lobby',
    raceNo: 0,
    seats: { s0: host },
    players: { [host]: player('Host', 0) },
  });
  /** Joining = claim a free seat slot + write your player entry, in one update. */
  const join = (uid: string, name: string, seat: number, asUid = uid) =>
    db(uid).ref('rooms/K7P2').update({ [`seats/s${seat}`]: asUid, [`players/${asUid}`]: player(name, seat) });

  it('anyone signed in creates a new room with a valid code', async () => {
    await assertSucceeds(db('h').ref('rooms/K7P2').set(room('h')));
    await assertFails(db('h').ref('rooms/K0P2').set(room('h')));
    await assertFails(db('h').ref('rooms/ABCDE').set(room('h')));
    await assertFails(db('h').ref('rooms/K7P3').set(room('someone-else')));
    await assertFails(anon().ref('rooms/K7P4').set(room('h')));
  });
  it('an existing room cannot be overwritten by someone else', async () => {
    await seed('rooms/K7P2', room('h'));
    await assertFails(db('x').ref('rooms/K7P2').set(room('x')));
    await assertSucceeds(db('x').ref('rooms/K7P2').get());
  });
  it('room-level fields are host only', async () => {
    await seed('rooms/K7P2', room('h'));
    await assertSucceeds(db('h').ref('rooms/K7P2/settings/duration').set(60));
    await assertSucceeds(db('h').ref('rooms/K7P2').update({ phase: 'countdown', startAt: 5, endAt: 9, text: 'go', seed: 3 }));
    await assertFails(db('x').ref('rooms/K7P2/phase').set('running'));
    await assertFails(db('h').ref('rooms/K7P2/settings/lang').set('ru'));
    await assertFails(db('h').ref('rooms/K7P2/createdAt').set(1));
    await assertFails(db('h').ref('rooms/K7P2/junk').set(1));
  });
  it('players join as themselves, max 4, names up to 24 chars', async () => {
    await seed('rooms/K7P2', room('h'));
    await assertSucceeds(join('p1', 'Ali', 1));
    await assertFails(join('p1', 'Fake', 2, 'p9'));
    await assertFails(join('p2', 'x'.repeat(25), 2));
    await assertFails(join('p2', 'Bek', 1)); // seat 1 is taken
    await assertFails(db('p2').ref('rooms/K7P2/players/p2').set(player('Bek', 2))); // no seat claimed
    await assertSucceeds(join('p2', 'Bek', 2));
    await assertSucceeds(join('p3', 'Dilya', 3));
    for (let seat = 0; seat < 4; seat++) await assertFails(join('p4', 'Fifth', seat));
    await assertSucceeds(db('p3').ref('rooms/K7P2/players/p3/ready').set(true));
    await assertSucceeds(db('h').ref('rooms/K7P2').update({ 'players/p3': null, 'seats/s3': null }));
    await assertSucceeds(join('p4', 'Fifth', 3));
    await assertFails(db('p4').ref('rooms/K7P2/seats/s1').remove());
    await assertSucceeds(db('p4').ref('rooms/K7P2').update({ 'players/p4': null, 'seats/s3': null }));
  });
  it('progress is per player; the host may clear it all', async () => {
    await seed('rooms/K7P2', room('h'));
    await seed('rooms/K7P2/seats/s1', 'p1');
    await seed('rooms/K7P2/players/p1', player('Ali', 1));
    await assertSucceeds(db('p1').ref('rooms/K7P2/progress/p1').set({ correct: 3, keys: 4 }));
    await assertSucceeds(
      db('p1').ref('rooms/K7P2/progress/p1').set({ race: 1, correct: 3, pos: 4, keys: 5, goodKeys: 4, wpm: 40, acc: 80, final: true }),
    );
    await assertFails(db('p1').ref('rooms/K7P2/progress/p1').set({ correct: 3, keys: 4, cheat: true }));
    await assertFails(db('p1').ref('rooms/K7P2/progress/h').set({ correct: 3, keys: 4 }));
    await assertFails(db('p1').ref('rooms/K7P2/progress').remove());
    await assertSucceeds(db('h').ref('rooms/K7P2/progress').remove());
  });
  it('host hand-over only when the host is offline or gone, and only to a player', async () => {
    await seed('rooms/K7P2', room('h'));
    await seed('rooms/K7P2/seats/s1', 'p1');
    await seed('rooms/K7P2/players/p1', player('Ali', 1));
    await assertFails(db('p1').ref('rooms/K7P2/hostUid').set('p1'));
    await seed('rooms/K7P2/players/h/online', false);
    await assertFails(db('stranger').ref('rooms/K7P2/hostUid').set('stranger'));
    await assertFails(db('p1').ref('rooms/K7P2/hostUid').set('ghost'));
    await assertSucceeds(db('p1').ref('rooms/K7P2/hostUid').set('p1'));
  });
  it('the host can hand over to another player directly', async () => {
    await seed('rooms/K7P2', room('h'));
    await seed('rooms/K7P2/seats/s1', 'p1');
    await seed('rooms/K7P2/players/p1', player('Ali', 1));
    await assertSucceeds(db('h').ref('rooms/K7P2/hostUid').set('p1'));
  });
  it('rooms older than an hour can be deleted by anyone; fresh ones cannot', async () => {
    await seed('rooms/OLD2', { ...room('h'), createdAt: Date.now() - 2 * HOUR });
    await seed('rooms/NEW2', room('h'));
    await assertSucceeds(db('x').ref('rooms/OLD2').remove());
    await assertFails(db('x').ref('rooms/NEW2').remove());
  });
  it('createdAt must be about now', async () => {
    await assertFails(db('h').ref('rooms/K7P2').set({ ...room('h'), createdAt: Date.now() - 2 * HOUR }));
  });
});

describe('roomIndex', () => {
  const key = (at: number, code: string) => `${at}_${code}`;

  it('only the old-rooms query is allowed', async () => {
    await seed(`roomIndex/${key(Date.now() - 2 * HOUR, 'OLD2')}`, 'OLD2');
    await seed(`roomIndex/${key(Date.now(), 'NEW2')}`, 'NEW2');
    const q = db('x').ref('roomIndex').orderByKey();
    const old = await assertSucceeds(q.endAt(String(Date.now() - HOUR - 60_000)).get());
    expect(Object.values(old.val() ?? {})).toEqual(['OLD2']);
    await assertFails(q.endAt(String(Date.now())).get());
    await assertFails(db('x').ref('roomIndex').get());
  });
  it('the host indexes their own new room', async () => {
    await seed('rooms/K7P2', { createdAt: 1, hostUid: 'h', settings: { difficulty: 'easy', duration: 30, lang: 'en' }, phase: 'lobby', seats: { s0: 'h' }, players: { h: { name: 'H', seat: 0, joinedAt: 1 } } });
    const k = key(Date.now(), 'K7P2');
    await assertFails(db('x').ref(`roomIndex/${k}`).set('K7P2'));
    await assertFails(db('h').ref(`roomIndex/${k}`).set('ABCD'));
    await assertFails(db('h').ref('roomIndex/bad_K7P2').set('K7P2'));
    await assertSucceeds(db('h').ref(`roomIndex/${k}`).set('K7P2'));
  });
  it('entries are removable when old or when their room is gone', async () => {
    const oldKey = key(Date.now() - 2 * HOUR, 'OLD2');
    const goneKey = key(Date.now(), 'GNE2');
    const liveKey = key(Date.now(), 'K7P2');
    await seed('rooms/K7P2', { createdAt: 1, hostUid: 'h' });
    await seed(`roomIndex/${oldKey}`, 'OLD2');
    await seed(`roomIndex/${goneKey}`, 'GNE2');
    await seed(`roomIndex/${liveKey}`, 'K7P2');
    await assertSucceeds(db('x').ref(`roomIndex/${oldKey}`).remove());
    await assertSucceeds(db('x').ref(`roomIndex/${goneKey}`).remove());
    await assertFails(db('x').ref(`roomIndex/${liveKey}`).remove());
  });
});

describe('everything else', () => {
  it('is denied', async () => {
    await assertFails(db('boss').ref('random').set(1));
    await assertFails(db('boss').ref('random').get());
  });
});
