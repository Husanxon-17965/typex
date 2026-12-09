// Server clock. serverNow() = Date.now() + offset.
// Baseline: Firebase's `.info/serverTimeOffset`. On top of that, NTP-style probes: write a server
// timestamp, time the round trip, and keep the sample with the smallest round trip.
import { get, onValue, ref, serverTimestamp, set } from 'firebase/database';
import { requireFirebase } from './app';

export interface ClockSample {
  /** Local Date.now() just before the write. */
  sentAt: number;
  /** Local Date.now() when the server confirmed the write. */
  ackAt: number;
  /** Server time stored by the write. */
  serverTime: number;
}

export interface ClockEstimate {
  /** Add to Date.now() to get server time. */
  offset: number;
  /** Round trip of the best sample (ms). */
  rtt: number;
  /** Worst-case error of the offset (ms) = half the best round trip. */
  error: number;
}

/** Picks the sample with the smallest round trip and assumes the server wrote halfway through it. */
export function estimateOffset(samples: ReadonlyArray<ClockSample>): ClockEstimate | null {
  let best: ClockSample | null = null;
  for (const s of samples) {
    const rtt = s.ackAt - s.sentAt;
    if (!Number.isFinite(rtt) || rtt < 0) continue;
    if (!best || rtt < best.ackAt - best.sentAt) best = s;
  }
  if (!best) return null;
  const rtt = best.ackAt - best.sentAt;
  return { offset: Math.round(best.serverTime - (best.sentAt + rtt / 2)), rtt, error: Math.ceil(rtt / 2) };
}

/** "clock in sync (±8 ms)" as on the admin Stations page. */
export function clockLabel(estimate: ClockEstimate | null): string {
  return estimate ? `clock in sync (±${estimate.error} ms)` : 'syncing clock…';
}

// ---- live state -------------------------------------------------------------------------

export interface ClockState {
  offset: number;
  /** Null until the probes have run. */
  estimate: ClockEstimate | null;
}

let state: ClockState = { offset: 0, estimate: null };
const listeners = new Set<(s: ClockState) => void>();

function setState(next: ClockState): void {
  state = next;
  for (const l of listeners) l(state);
}

export function serverNow(): number {
  return Date.now() + state.offset;
}

export function getClockState(): ClockState {
  return state;
}

export function onClockChange(cb: (s: ClockState) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Reads a probe back: the server time, or null if the slot holds someone else's probe (another tab). */
export function readProbe(raw: unknown, nonce: string): number | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { t, n } = raw as { t?: unknown; n?: unknown };
  return n === nonce && typeof t === 'number' ? t : null;
}

/** Runs `count` probes in a row (needs a signed-in user). */
export async function probeClock(uid: string, count = 5): Promise<ClockEstimate | null> {
  const { db } = requireFirebase();
  const slot = ref(db, `clock/${uid}`);
  const samples: ClockSample[] = [];
  for (let i = 0; i < count; i++) {
    // A nonce per probe: other tabs of the same user share this slot and may write in between.
    const nonce = Math.random().toString(36).slice(2, 12);
    const sentAt = Date.now();
    await set(slot, { t: serverTimestamp(), n: nonce });
    const ackAt = Date.now();
    const serverTime = readProbe((await get(slot)).val(), nonce);
    if (serverTime !== null) samples.push({ sentAt, ackAt, serverTime });
  }
  return estimateOffset(samples);
}

const RESYNC_MS = 5 * 60_000;
let running = 0;
let stopShared: (() => void) | null = null;

/**
 * Keeps the clock in sync while at least one caller holds it: baseline from `.info/serverTimeOffset`,
 * probes after every (re)connect and every 5 minutes. Returns release.
 */
export function startClockSync(uid: string): () => void {
  running++;
  if (running === 1) stopShared = runClockSync(uid);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    running--;
    if (running === 0 && stopShared) {
      stopShared();
      stopShared = null;
    }
  };
}

function runClockSync(uid: string): () => void {
  const { db } = requireFirebase();
  let alive = true;
  let busy = false;

  const probe = async () => {
    if (busy || !alive) return;
    busy = true;
    try {
      const est = await probeClock(uid);
      if (alive && est) setState({ offset: est.offset, estimate: est });
    } catch {
      // offline or denied: keep the previous value, try again on the next connect
    } finally {
      busy = false;
    }
  };

  const offOffset = onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
    const v: unknown = snap.val();
    if (typeof v === 'number' && !state.estimate) setState({ offset: v, estimate: null });
  });
  const offConnected = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) void probe();
  });
  const timer = window.setInterval(() => void probe(), RESYNC_MS);

  return () => {
    alive = false;
    offOffset();
    offConnected();
    window.clearInterval(timer);
  };
}
