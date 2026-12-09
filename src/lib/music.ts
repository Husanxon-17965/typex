// Background music: a soft synth loop (see musicScore.ts) played with Web Audio, no sound files.
// Screens that want it call useBackgroundMusic(); it plays while at least one of them is mounted,
// and fades out during races, when the tab is hidden, when sound is muted or music is turned off.
// Stations never ask for it: two stand laptops playing the same loop out of sync would clash.

import { useEffect, useState } from 'react';
import { audio, isAudioUnlocked, isMuted, onAudioUnlock, onMutedChange } from './sound';
import { STEP_SEC, midiToHz, voicesAt, type Voice } from './musicScore';

const KEY_MUSIC = 'typex.music';
const VOLUME = 0.9; // master level of the music bus (still below the countdown beeps)
const FADE_IN = 1.2;
const FADE_OUT = 0.7;
const LOOKAHEAD = 0.15; // seconds of notes scheduled ahead
const TICK_MS = 30;
const RELEASE_DELAY_MS = 350; // screen A unmounts, screen B mounts: keep playing

let musicOn = readMusicOn();
let demand = 0;
const musicListeners = new Set<(on: boolean) => void>();
const demandListeners = new Set<(wanted: boolean) => void>();

function readMusicOn(): boolean {
  try {
    return window.localStorage.getItem(KEY_MUSIC) !== '0';
  } catch {
    return true;
  }
}

export function isMusicOn(): boolean {
  return musicOn;
}

export function setMusicOn(next: boolean): void {
  musicOn = next;
  try {
    window.localStorage.setItem(KEY_MUSIC, next ? '1' : '0');
  } catch {
    // ignore
  }
  for (const l of musicListeners) l(musicOn);
  update();
}

export function onMusicChange(cb: (on: boolean) => void): () => void {
  musicListeners.add(cb);
  return () => musicListeners.delete(cb);
}

/** True while some screen asks for music (the music toggle is only shown then). */
export function isMusicWanted(): boolean {
  return demand > 0;
}

export function onMusicWantedChange(cb: (wanted: boolean) => void): () => void {
  demandListeners.add(cb);
  return () => demandListeners.delete(cb);
}

function setDemand(next: number): void {
  const was = demand > 0;
  demand = next;
  if (was !== demand > 0) for (const l of demandListeners) l(demand > 0);
  update();
}

/** Plays the background loop while the calling screen is mounted (and `active`). */
export function useBackgroundMusic(active = true): void {
  useEffect(() => {
    if (!active) return;
    setDemand(demand + 1);
    return () => {
      // a short delay so moving between two music screens doesn't restart the loop
      window.setTimeout(() => setDemand(Math.max(0, demand - 1)), RELEASE_DELAY_MS);
    };
  }, [active]);
}

/** React state for the music toggle. */
export function useMusicState(): { on: boolean; wanted: boolean } {
  const [on, setOn] = useState(isMusicOn);
  const [wanted, setWanted] = useState(isMusicWanted);
  useEffect(() => {
    // screens may have asked for music before this subscribed: read the current value too
    setOn(isMusicOn());
    setWanted(isMusicWanted());
    const offOn = onMusicChange(setOn);
    const offWanted = onMusicWantedChange(setWanted);
    return () => {
      offOn();
      offWanted();
    };
  }, []);
  return { on, wanted };
}

// ---------- engine ----------

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  bus: GainNode;
  delaySend: GainNode;
  noise: AudioBuffer;
}

let engine: Engine | null = null;
let playing = false;
let timer: number | undefined;
let stopTimer: number | undefined;
let nextTime = 0;
let step = 0;

function shouldPlay(): boolean {
  const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
  return demand > 0 && musicOn && !isMuted() && visible && isAudioUnlocked();
}

function update(): void {
  if (shouldPlay()) start();
  else stop();
}

function build(ctx: AudioContext): Engine {
  const master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  const bus = ctx.createGain();
  bus.gain.value = 1;
  bus.connect(comp).connect(master).connect(ctx.destination);

  // dotted-8th echo on the arp, darkened so it stays smooth
  const delaySend = ctx.createGain();
  delaySend.gain.value = 0.32;
  const delay = ctx.createDelay(1);
  delay.delayTime.value = STEP_SEC * 3;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 2200;
  delaySend.connect(delay).connect(tone).connect(feedback).connect(delay);
  tone.connect(bus);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  return { ctx, master, bus, delaySend, noise };
}

function start(): void {
  window.clearTimeout(stopTimer);
  const ctx = audio();
  if (!ctx) return;
  if (!engine || engine.ctx !== ctx) engine = build(ctx);
  const g = engine.master.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(Math.max(0.0001, g.value), now);
  g.linearRampToValueAtTime(VOLUME, now + FADE_IN);
  if (!playing) {
    playing = true;
    if (timer === undefined) {
      step = 0;
      nextTime = now + 0.08;
      timer = window.setInterval(tick, TICK_MS);
    }
  }
}

function stop(): void {
  if (!playing || !engine) return;
  playing = false;
  const { ctx, master } = engine;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0, now + FADE_OUT);
  window.clearTimeout(stopTimer);
  stopTimer = window.setTimeout(() => {
    window.clearInterval(timer);
    timer = undefined;
  }, FADE_OUT * 1000 + 100);
}

function tick(): void {
  if (!engine) return;
  const { ctx } = engine;
  // after a long stall (sleep, busy page) jump ahead instead of playing a burst of notes
  if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    for (const v of voicesAt(step)) play(engine, v, nextTime);
    step++;
    nextTime += STEP_SEC;
  }
}

function envelope(ctx: AudioContext, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function play(e: Engine, v: Voice, t: number): void {
  const { ctx, bus } = e;
  switch (v.kind) {
    case 'pad': {
      const len = v.beats * 4 * STEP_SEC;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      filter.frequency.setValueAtTime(1200, t);
      filter.frequency.linearRampToValueAtTime(2400, t + len * 0.6);
      filter.frequency.linearRampToValueAtTime(1400, t + len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.25);
      g.gain.setValueAtTime(0.07, t + len - 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + len + 0.25);
      filter.connect(g).connect(bus);
      for (const n of v.notes) {
        for (const detune of [-8, 8]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = midiToHz(n);
          o.detune.value = detune;
          o.connect(filter);
          o.start(t);
          o.stop(t + len + 0.3);
        }
      }
      return;
    }
    case 'bass': {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      filter.Q.value = 2;
      const g = envelope(ctx, t, 0.2, 0.006, 0.24);
      filter.connect(g).connect(bus);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiToHz(v.note);
      o.connect(filter);
      o.start(t);
      o.stop(t + 0.32);
      return;
    }
    case 'arp': {
      const g = envelope(ctx, t, v.accent ? 0.2 : 0.15, 0.005, 0.3);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, t);
      filter.frequency.exponentialRampToValueAtTime(1200, t + 0.25);
      filter.connect(g);
      g.connect(bus);
      g.connect(e.delaySend);
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = midiToHz(v.note);
      o.connect(filter);
      o.start(t);
      o.stop(t + 0.32);
      return;
    }
    case 'kick': {
      const g = envelope(ctx, t, 0.32, 0.004, 0.24);
      g.connect(bus);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.3);
      return;
    }
    case 'hat': {
      const src = ctx.createBufferSource();
      src.buffer = e.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7500;
      const g = envelope(ctx, t, v.open ? 0.06 : 0.05, 0.002, v.open ? 0.16 : 0.04);
      src.connect(hp).connect(g).connect(bus);
      src.start(t, Math.random() * 0.5);
      src.stop(t + 0.2);
      return;
    }
  }
}

if (typeof window !== 'undefined') {
  onMutedChange(update);
  onAudioUnlock(update);
  document.addEventListener('visibilitychange', update);
}
