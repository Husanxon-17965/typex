// Cups and their bracket: every database read/write for cups lives here (admin only writes).
// The bracket logic itself is pure (src/cup/bracket.ts); here we load, apply and save.
import { get, limitToLast, onValue, push, query, ref, update } from 'firebase/database';
import { requireFirebase } from '../firebase/app';
import { serverNow } from '../firebase/clock';
import {
  championPath,
  createCup,
  markLive,
  matchLabel,
  matchShort,
  parseCup,
  recordResult,
  roadFrom,
  roundName,
  serializeCup,
  unmarkLive,
  type Cup,
  type CupOptions,
  type Match,
} from '../cup/bracket';
import type { ChampionInfo, DuelResults, Live } from '../cup/live';
import { clearLive, loadDuel } from './live';
import { newCupCode } from './stations';

const dbRef = (path: string) => ref(requireFirebase().db, path);

export interface LogEntry {
  id: string;
  at: number;
  text: string;
  /** name shown highlighted at the start (the winner) */
  hl: string | null;
}

/** Admin: the active cup (config/cup/cupId). undefined while loading, null when there is none. */
export function watchActiveCup(cb: (cup: Cup | null) => void): () => void {
  let offCup: (() => void) | null = null;
  let current = '';
  const offConfig = onValue(dbRef('config/cup/cupId'), (snap) => {
    const id = typeof snap.val() === 'string' ? (snap.val() as string) : '';
    if (id === current && offCup) return;
    current = id;
    offCup?.();
    offCup = null;
    if (!id) {
      cb(null);
      return;
    }
    offCup = onValue(dbRef(`cups/${id}`), (s) => cb(parseCup(id, s.val())));
  });
  return () => {
    offConfig();
    offCup?.();
  };
}

export function watchCupLog(cupId: string, cb: (entries: LogEntry[]) => void): () => void {
  return onValue(query(dbRef(`cups/${cupId}/log`), limitToLast(40)), (snap) => {
    const out: LogEntry[] = [];
    snap.forEach((child) => {
      const v = child.val() as { at?: unknown; text?: unknown; hl?: unknown } | null;
      if (v && typeof v.text === 'string') {
        out.push({
          id: child.key ?? '',
          at: typeof v.at === 'number' ? v.at : 0,
          text: v.text,
          hl: typeof v.hl === 'string' ? v.hl : null,
        });
      }
    });
    cb(out.reverse());
  });
}

export async function logCup(cupId: string, text: string, hl: string | null = null): Promise<void> {
  await push(dbRef(`cups/${cupId}/log`), { at: Math.round(serverNow()), text, ...(hl ? { hl } : {}) });
}

async function loadCup(id: string): Promise<Cup | null> {
  return parseCup(id, (await get(dbRef(`cups/${id}`))).val());
}

/** Saves the cup fields and bracket (the activity log is left alone). */
export async function saveCup(cup: Cup): Promise<void> {
  await update(dbRef(`cups/${cup.id}`), { drawn: null, champion: null, ...serializeCup(cup) });
}

/** Load → change → save. Returns the new cup (or null when it is gone). */
export async function modifyCup(id: string, change: (cup: Cup) => Cup): Promise<Cup | null> {
  const cup = await loadCup(id);
  if (!cup) return null;
  const next = change(cup);
  if (next !== cup) await saveCup(next);
  return next;
}

/**
 * Admin: a new cup becomes the active one, with a fresh cup code (both stations connect again).
 * Returns the new cup id.
 */
export async function createActiveCup(o: Omit<CupOptions, 'id' | 'createdAt'>, oldCode: string | null): Promise<string> {
  const id = push(dbRef('cups')).key;
  if (!id) throw new Error('no id');
  const cup = createCup({ ...o, id, createdAt: Math.round(serverNow()) });
  await update(dbRef(`cups/${id}`), serializeCup(cup));
  await newCupCode(id, oldCode);
  await logCup(id, `Cup created · ${o.size} players`);
  return id;
}

// ---- live duel <-> bracket ----------------------------------------------------------------

/** If the duel on the laptops is a cup duel without a result, put it back in the queue. */
export async function releaseLiveMatch(live: Live | null): Promise<void> {
  if (!live || live.mode !== 'cup' || !live.cupId || !live.matchId) return;
  const matchId = live.matchId;
  await modifyCup(live.cupId, (c) => unmarkLive(c, matchId));
}

/** Admin: stop / clear the live duel (a cup duel without result goes back to the queue). */
export async function endLiveDuel(live: Live | null): Promise<void> {
  await releaseLiveMatch(live);
  await clearLive();
}

/** Admin: put a queued cup duel on the laptops (match-ready screen). */
export async function loadCupMatch(cup: Cup, match: Match, current: Live | null): Promise<void> {
  if (!match.a || !match.b) return;
  await releaseLiveMatch(current);
  const next = await modifyCup(cup.id, (c) => markLive(c, match.id));
  if (!next || next.matches[match.id]?.status !== 'live') throw new Error('not startable');
  await loadDuel({
    mode: 'cup',
    cupId: cup.id,
    matchId: match.id,
    cupName: cup.name,
    cupSize: cup.size,
    roundName: roundName(cup.size, match.round),
    matchNo: match.round === Math.log2(cup.size) ? 0 : match.slot + 1,
    road: roadFrom(cup.size, match.round),
    drawNext: cup.pairing === 'draw',
    names: { A: match.a, B: match.b },
    difficulty: cup.difficulty,
    duration: cup.duration,
    lang: cup.lang,
  });
}

/** Referee: the duel started (activity log). */
export async function logMatchStarted(live: Live): Promise<void> {
  if (live.mode !== 'cup' || !live.cupId || !live.matchId) return;
  const cup = await loadCup(live.cupId);
  const m = cup?.matches[live.matchId];
  if (cup && m) await logCup(cup.id, `${matchShort(cup.size, m)} started`);
}

/**
 * Referee: a cup duel's result goes into the bracket (tie → stays on the laptops for a rematch).
 * Returns the champion after the final, so the result and the champion go to the laptops in one
 * write. Safe to call twice: an already recorded duel changes nothing.
 */
export async function recordCupResult(live: Live, res: DuelResults): Promise<ChampionInfo | null> {
  if (live.mode !== 'cup' || !live.cupId || !live.matchId) return null;
  const matchId = live.matchId;
  const before = await loadCup(live.cupId);
  const m = before?.matches[matchId];
  if (!before || !m) return null;
  const next = recordResult(
    before,
    matchId,
    {
      scoreA: res.A.score,
      scoreB: res.B.score,
      statsA: { wpm: res.A.wpm, acc: res.A.acc },
      statsB: { wpm: res.B.wpm, acc: res.B.acc },
      winner: res.winner === 'A' ? 'a' : res.winner === 'B' ? 'b' : null,
    },
    Math.round(serverNow()),
  );
  const championOf = (c: Cup): ChampionInfo | null =>
    c.champion ? { name: c.champion, path: championPath(c, c.champion) } : null;
  if (next === before) return championOf(before);
  await saveCup(next);
  const label = matchLabel(before.size, m);
  if (res.winner === null) {
    await logCup(before.id, `Tie in ${label}: ${m.a} ${res.A.score}–${res.B.score} ${m.b} · rematch`);
    return null;
  }
  const win = res.winner === 'A' ? res.A.score : res.B.score;
  const lose = res.winner === 'A' ? res.B.score : res.A.score;
  const winner = (res.winner === 'A' ? m.a : m.b) ?? 'Winner';
  const loser = (res.winner === 'A' ? m.b : m.a) ?? '';
  await logCup(before.id, ` beat ${loser} ${win}–${lose}`, winner);
  if (next.champion && !before.champion) await logCup(before.id, ' wins the cup!', next.champion);
  return championOf(next);
}

/** Admin: add a duel / draw / close round 1 etc. with a log line. */
export async function changeCup(cup: Cup, next: Cup, logText?: string, hl?: string): Promise<void> {
  if (next === cup) return;
  await saveCup(next);
  if (logText) await logCup(cup.id, logText, hl ?? null);
}
