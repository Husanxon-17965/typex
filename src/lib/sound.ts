// Short synth beeps (Web Audio, no sound files): 3-2-1-GO and a small win jingle. Mute is kept
// in localStorage. Browsers only allow sound after a user gesture, so the context is created
// (or resumed) on the first key press / click.

const KEY_MUTED = 'typex.muted';
const listeners = new Set<(muted: boolean) => void>();

let ctx: AudioContext | null = null;
let muted = readMuted();

function readMuted(): boolean {
  try {
    return window.localStorage.getItem(KEY_MUTED) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    window.localStorage.setItem(KEY_MUTED, next ? '1' : '0');
  } catch {
    // ignore
  }
  for (const l of listeners) l(muted);
}

export function onMutedChange(cb: (muted: boolean) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** The shared AudioContext (null where Web Audio is missing). Also used by the background music. */
export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

let unlocked = false;
const unlockListeners = new Set<() => void>();

/** True once the user has clicked or pressed a key (browsers block sound before that). */
export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function onAudioUnlock(cb: () => void): () => void {
  unlockListeners.add(cb);
  return () => unlockListeners.delete(cb);
}

/** Call once at startup: unlocks audio on the first user gesture. */
export function unlockAudioOnGesture(): void {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    audio();
    unlocked = true;
    for (const l of unlockListeners) l();
    window.removeEventListener('keydown', unlock);
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
  // Some browsers allow sound right away (Chrome with --autoplay-policy=no-user-gesture-required,
  // or a site the user plays often): then music starts on page load, without waiting for a click.
  if (navigator.userActivation?.hasBeenActive === false && typeof window.AudioContext === 'function') {
    try {
      const probe = new window.AudioContext();
      if (probe.state === 'running') {
        ctx = probe;
        unlock();
      } else {
        void probe.close().catch(() => undefined);
      }
    } catch {
      // ignore: the first click or key press unlocks it
    }
  }
}

/** One tone, `delay` seconds from now. */
function tone(freq: number, delay: number, length: number, volume = 0.18, type: OscillatorType = 'square'): void {
  const a = audio();
  if (!a || muted) return;
  const t = a.currentTime + Math.max(0, delay);
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/**
 * 3-2-1-GO for a start `msUntilStart` from now: short low beeps at 3, 2, 1 and a higher, longer
 * GO. Scheduled on the audio clock, so it stays exact even if the page is busy. Beeps already in
 * the past are skipped. Returns cancel (best effort: unplayed beeps are not scheduled yet).
 */
export function countdownBeeps(msUntilStart: number): () => void {
  const timers: number[] = [];
  const plan: Array<[number, number, number]> = [
    [msUntilStart - 3000, 440, 0.12],
    [msUntilStart - 2000, 440, 0.12],
    [msUntilStart - 1000, 440, 0.12],
    [msUntilStart, 880, 0.35],
  ];
  for (const [at, freq, len] of plan) {
    if (at < -150) continue;
    // wake up ~200 ms early and put the beep on the audio clock (keeps cancel possible)
    const lead = Math.min(200, Math.max(0, at));
    timers.push(window.setTimeout(() => tone(freq, lead / 1000, len), Math.max(0, at - lead)));
  }
  return () => timers.forEach((id) => window.clearTimeout(id));
}

/** A short rising jingle (win, personal best, champion). */
export function winJingle(): void {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 0.14, 'triangle'));
}
