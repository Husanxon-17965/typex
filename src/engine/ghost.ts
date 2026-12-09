// Ghost caret: the best run stored as "correct characters at each 100 ms".

export const GHOST_STEP_MS = 100;

/** trace[i] = correct characters typed by i × 100 ms. `correctTimes` must be sorted (ms). */
export function buildGhostTrace(correctTimes: ReadonlyArray<number>, elapsedMs: number): number[] {
  const steps = Math.ceil(elapsedMs / GHOST_STEP_MS);
  const trace: number[] = [];
  let n = 0;
  for (let i = 0; i <= steps; i++) {
    const limit = i * GHOST_STEP_MS;
    while (n < correctTimes.length && (correctTimes[n] ?? Infinity) <= limit) n++;
    trace.push(n);
  }
  return trace;
}

/** Ghost position (characters) at a time; holds the last value after the ghost's run ended. */
export function ghostPosition(trace: ReadonlyArray<number>, elapsedMs: number): number {
  if (trace.length === 0) return 0;
  const i = Math.floor(Math.max(0, elapsedMs) / GHOST_STEP_MS);
  return trace[Math.min(i, trace.length - 1)] ?? 0;
}

export function isGhostTrace(v: unknown): v is number[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'number' && Number.isFinite(x));
}
