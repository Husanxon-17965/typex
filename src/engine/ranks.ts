export type Rank = 'Turtle' | 'Human' | 'Developer' | 'Hacker' | 'Machine';

/** Turtle < 20, Human 20–39, Developer 40–59, Hacker 60–79, Machine ≥ 80 WPM (rounded WPM). */
export function rankFor(wpm: number): Rank {
  const w = Math.round(wpm);
  if (w >= 80) return 'Machine';
  if (w >= 60) return 'Hacker';
  if (w >= 40) return 'Developer';
  if (w >= 20) return 'Human';
  return 'Turtle';
}
