// The background loop as data (pure, tested): a smooth, upbeat synth groove at 112 BPM in
// A minor, Am – F – C – G. 16 bars per cycle: 4 bars intro (pad, bass, hats), then 12 bars with
// a soft arpeggio whose pattern changes every 4 bars so the loop doesn't wear out.

export const BPM = 112;
export const STEPS_PER_BAR = 16; // 16th notes
export const BARS_PER_CYCLE = 16;
export const STEP_SEC = 60 / BPM / 4;

interface Chord {
  bass: number; // MIDI note
  pad: readonly [number, number, number];
}

const CHORDS: readonly Chord[] = [
  { bass: 45, pad: [57, 60, 64] }, // Am
  { bass: 41, pad: [57, 60, 65] }, // F (A C F, smooth voice leading)
  { bass: 48, pad: [55, 60, 64] }, // C
  { bass: 43, pad: [55, 59, 62] }, // G
];

// arp patterns: index into the chord tones (+12), 3 = top note an octave higher, -1 = rest
const ARPS: readonly (readonly number[])[] = [
  [0, -1, 1, 2, -1, 1, 3, -1, 0, -1, 1, 2, -1, 2, 1, -1],
  [2, 1, 0, -1, 1, 2, 3, -1, 2, 1, -1, 0, 1, -1, 2, -1],
  [0, 1, 2, 3, -1, 2, 1, -1, 0, 1, 2, -1, 3, -1, 2, 1],
];

// bass rhythm in 16ths: root, with an octave pop for bounce
const BASS: readonly (number | null)[] = [0, null, null, 0, null, null, 0, null, 0, null, null, 0, null, 12, 0, null];

export type Voice =
  | { kind: 'pad'; notes: readonly number[]; beats: number }
  | { kind: 'bass'; note: number }
  | { kind: 'arp'; note: number; accent: boolean }
  | { kind: 'kick' }
  | { kind: 'hat'; open: boolean };

/** Everything that starts on 16th-note `step` (counted from the start of the music). */
export function voicesAt(step: number): Voice[] {
  const s = ((step % (STEPS_PER_BAR * BARS_PER_CYCLE)) + STEPS_PER_BAR * BARS_PER_CYCLE) % (STEPS_PER_BAR * BARS_PER_CYCLE);
  const bar = Math.floor(s / STEPS_PER_BAR);
  const inBar = s % STEPS_PER_BAR;
  const chord = CHORDS[bar % CHORDS.length] as Chord;
  const out: Voice[] = [];
  const intro = bar < 4;

  if (inBar === 0) out.push({ kind: 'pad', notes: chord.pad, beats: 4 });

  const b = BASS[inBar];
  if (b !== null && b !== undefined) out.push({ kind: 'bass', note: chord.bass + b });

  if (!intro) {
    const pattern = ARPS[Math.floor((bar - 4) / 4) % ARPS.length] as readonly number[];
    const idx = pattern[inBar] ?? -1;
    if (idx >= 0) {
      const note = idx === 3 ? (chord.pad[0] as number) + 24 : (chord.pad[idx] as number) + 12;
      out.push({ kind: 'arp', note, accent: inBar % 4 === 0 });
    }
  }

  // soft four-on-the-floor once the arp is in; just beats 1 and 3 in the intro
  if (inBar % 4 === 0 && (!intro || inBar % 8 === 0)) out.push({ kind: 'kick' });
  if (inBar % 4 === 2) out.push({ kind: 'hat', open: inBar === 14 && bar % 2 === 1 });
  else if (!intro && inBar % 2 === 1 && inBar % 4 === 3) out.push({ kind: 'hat', open: false });

  return out;
}

export function midiToHz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}
