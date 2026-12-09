import { useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import { serverNow } from '../../firebase/clock';
import { TypingSession } from '../../engine/typing';
import type { RaceTextHandle } from './RaceText';
import { INPUT_SENTINEL } from '../../engine/keys';
import { useTypingFocus } from './useTypingFocus';
import { isTouchTyping, TYPING_INPUT_ATTR, useTypingKeys } from './useTypingKeys';

const TICK_MS = 100;
const WRITE_EVERY_MS = 200; // max 5 progress writes per second
const ERROR_FLASH_MS = 350;

/** What a racer reports (the caller adds its race/run id). */
export interface ProgressFields {
  correct: number;
  pos: number;
  keys: number;
  goodKeys: number;
  wpm: number;
  acc: number;
  finishedAt?: number;
  /** last write of this racer: results need not wait any longer for them */
  final?: boolean;
}

function fieldsOf(session: TypingSession, now: number, final: boolean): ProgressFields {
  const st = session.stats(now);
  const p: ProgressFields = {
    correct: session.correct,
    pos: session.pos,
    keys: st.keys,
    goodKeys: st.keys - st.wrong,
    wpm: Math.round((final ? st.wpm : session.live(now).wpm) * 100) / 100,
    acc: Math.round(st.acc * 100) / 100,
  };
  if (session.finishedAt !== null) p.finishedAt = Math.round(session.finishedAt);
  if (final) p.final = true;
  return p;
}

export interface RaceTypingOptions {
  text: string;
  durationMs: number;
  /** server time when typing starts for everyone */
  startAt: number;
  /** false = watch only (joined late / refreshed mid-race). Read once, on mount. */
  canRace: boolean;
  write: (p: ProgressFields) => void;
}

export interface RaceTyping {
  session: TypingSession | null;
  /** server time of this render */
  now: number;
  started: boolean;
  /** this racer is done (time up or text finished), or watching and time is up */
  over: boolean;
  error: boolean;
  textRef: RefObject<RaceTextHandle | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  /** keys reach the game (window focused; on phones also the keyboard open) */
  windowFocused: boolean;
  refocus: (e?: { preventDefault: () => void }) => void;
  /** "Click here to focus" / "Tap here to type" */
  focusLabel: string;
}

/**
 * A shared race on the server clock (friend rooms and cup duels): typing session, keys,
 * 10 ticks/s, progress writes (max 5/s, one right away to register, one final), focus tracking.
 */
export function useRaceTyping({ text, durationMs, startAt, canRace, write }: RaceTypingOptions): RaceTyping {
  const [session] = useState<TypingSession | null>(() => {
    if (!canRace || !text) return null;
    const s = new TypingSession(text, durationMs);
    s.start(startAt);
    return s;
  });
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [errorAt, setErrorAt] = useState<number | null>(null);
  const textRef = useRef<RaceTextHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focus = useTypingFocus(inputRef);
  const writeRef = useRef(write);
  writeRef.current = write;
  const sent = useRef({ at: 0, keys: -1, pos: -1, final: false });

  const now = serverNow();
  const over = session ? session.isOver(now) : now >= startAt + durationMs;

  const send = (final: boolean) => {
    if (!session || sent.current.final) return;
    const t = serverNow();
    sent.current = { at: t, keys: session.strokes.length, pos: session.pos, final };
    writeRef.current(fieldsOf(session, t, final));
  };
  const sendRef = useRef(send);
  sendRef.current = send;

  // register right away, then: clock, throttled writes, final write
  useEffect(() => {
    if (session) sendRef.current(false);
    const id = window.setInterval(() => {
      const t = serverNow();
      if (session && !sent.current.final) {
        if (session.isOver(t)) sendRef.current(true);
        else if (
          t - sent.current.at >= WRITE_EVERY_MS &&
          (session.strokes.length !== sent.current.keys || session.pos !== sent.current.pos)
        ) {
          sendRef.current(false);
        }
      }
      rerender();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [session]);

  // the final write right at the end time (the 100 ms tick may be slowed down in a background tab)
  useEffect(() => {
    if (!session) return;
    const wait = Math.max(0, startAt + durationMs - serverNow()) + 20;
    const id = window.setTimeout(() => {
      if (session.isOver(serverNow())) sendRef.current(true);
    }, wait);
    return () => window.clearTimeout(id);
  }, [session, startAt, durationMs]);

  useTypingKeys(
    {
      onChar: (ch) => {
        if (!session) return;
        const t = serverNow();
        if (t < startAt) return;
        const r = session.press(ch, t);
        if (r === 'blocked') {
          setErrorAt(t);
          textRef.current?.shake();
        } else if (r !== 'ignored') {
          setErrorAt(null);
        }
        if (r === 'finished') send(true);
        rerender();
      },
      onBackspace: (word) => {
        if (!session) return;
        const t = serverNow();
        if (t >= startAt && session.backspace(t, word)) {
          setErrorAt(null);
          rerender();
        }
      },
    },
    !!session && !over,
  );

  useEffect(() => {
    if (errorAt === null) return;
    const id = window.setTimeout(() => setErrorAt(null), ERROR_FLASH_MS);
    return () => window.clearTimeout(id);
  }, [errorAt]);

  return {
    session,
    now,
    started: now >= startAt,
    over,
    error: errorAt !== null,
    textRef,
    inputRef,
    windowFocused: focus.focused,
    refocus: focus.refocus,
    focusLabel: focus.label,
  };
}

/** Hidden input that holds keyboard focus (blocks autocorrect / IME suggestions). */
export function TypingInput({ inputRef }: { inputRef: RefObject<HTMLInputElement | null> }) {
  // Phones: uncontrolled, the on-screen keyboard writes into it (useTypingKeys reads the changes).
  // Laptops: always empty, keys are read from key presses.
  const [touch] = useState(isTouchTyping);
  const value = touch ? { defaultValue: INPUT_SENTINEL } : { value: '', onChange: () => undefined };
  return (
    <input
      ref={inputRef}
      className="typing-input"
      aria-label="Typing input"
      {...{ [TYPING_INPUT_ATTR]: '' }}
      {...value}
      inputMode="text"
      enterKeyHint="done"
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
    />
  );
}

/** "Click here to focus" over the text when the window lost focus. */
export function FocusOverlay({ race }: { race: RaceTyping }) {
  if (!race.session || race.over || race.windowFocused) return null;
  return (
    <button type="button" className="typing-focus" onClick={() => race.refocus()}>
      {race.focusLabel}
    </button>
  );
}
