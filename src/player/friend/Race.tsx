import { useEffect, useReducer, useRef, useState } from 'react';
import { serverNow } from '../../firebase/clock';
import { TypingSession } from '../../engine/typing';
import { writeProgress, type ProgressWrite } from '../../realtime/rooms';
import {
  laneFill,
  liveOrder,
  placeLabel,
  playerOf,
  racers,
  seatTone,
  type Room,
  type RoomProgress,
} from '../../rooms/room';
import { BarProgress, Logo, Stage, cx } from '../../ui';
import { RaceText, type OtherCaret, type RaceTextHandle } from '../components/RaceText';
import { useTypingKeys } from '../components/useTypingKeys';
import { DIFFICULTY_LABEL } from '../solo/labels';

const TICK_MS = 100;
const WRITE_EVERY_MS = 200; // max 5 progress writes per second
const ERROR_FLASH_MS = 350;
/** Players whose screen sees the countdown this late can still race (slow connection). */
const LATE_JOIN_MS = 3000;

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function progressOf(session: TypingSession, race: number, now: number, final: boolean): ProgressWrite {
  const st = session.stats(now);
  const live = session.live(now);
  const p: ProgressWrite = {
    race,
    correct: session.correct,
    pos: session.pos,
    keys: st.keys,
    goodKeys: st.keys - st.wrong,
    wpm: Math.round((final ? st.wpm : live.wpm) * 100) / 100,
    acc: Math.round(st.acc * 100) / 100,
  };
  if (session.finishedAt !== null) p.finishedAt = Math.round(session.finishedAt);
  return p;
}

/** Screen 07 – the synced race. Typing starts for everyone at the server time `startAt`. */
export function Race({ room, uid }: { room: Room; uid: string }) {
  const [session] = useState<TypingSession | null>(() => {
    const mine = room.progress.some((p) => p.uid === uid && p.race === room.raceNo);
    const inTime = serverNow() < room.startAt + LATE_JOIN_MS;
    if (mine || !inTime || !room.text) return null; // refreshed mid-race or joined late: watch
    const s = new TypingSession(room.text, room.settings.duration * 1000);
    s.start(room.startAt);
    return s;
  });
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [errorAt, setErrorAt] = useState<number | null>(null);
  const [windowFocused, setWindowFocused] = useState(true);
  const textRef = useRef<RaceTextHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sent = useRef({ at: 0, keys: -1, pos: -1, final: false });

  const now = serverNow();
  const started = now >= room.startAt;
  const over = session ? session.isOver(now) : now >= room.endAt;

  const send = (final: boolean) => {
    if (!session || sent.current.final) return;
    const t = serverNow();
    sent.current = { at: t, keys: session.strokes.length, pos: session.pos, final };
    void writeProgress(room.code, uid, progressOf(session, room.raceNo, t, final)).catch(() => undefined);
  };

  // register as a racer right away (the host clears progress when the race starts)
  useEffect(() => {
    if (session) send(false);
  }, []);

  // clock + throttled progress writes + the final write
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = serverNow();
      if (session && !sent.current.final) {
        if (session.isOver(t)) send(true);
        else if (
          t - sent.current.at >= WRITE_EVERY_MS &&
          (session.strokes.length !== sent.current.keys || session.pos !== sent.current.pos)
        ) {
          send(false);
        }
      }
      rerender();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [session]);

  useTypingKeys(
    {
      onChar: (ch) => {
        if (!session) return;
        const t = serverNow();
        if (t < room.startAt) return;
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
        if (t >= room.startAt && session.backspace(t, word)) {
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

  useEffect(() => {
    const onBlur = () => setWindowFocused(false);
    const onFocus = () => setWindowFocused(true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    inputRef.current?.focus();
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // lanes: my numbers come from the local session (instant), the others' from the database
  const list: RoomProgress[] = racers(room).map((p) =>
    p.uid === uid && session
      ? { ...p, correct: session.correct, pos: session.pos, wpm: session.live(now).wpm, acc: session.live(now).acc }
      : p,
  );
  if (session && !list.some((p) => p.uid === uid)) {
    const live = session.live(now);
    list.push({ uid, race: room.raceNo, correct: session.correct, pos: session.pos, keys: 0, goodKeys: 0, wpm: live.wpm, acc: live.acc, finishedAt: null });
  }
  const ordered = liveOrder(list);
  const others: OtherCaret[] = list
    .filter((p) => p.uid !== uid)
    .map((p) => {
      const pl = playerOf(room, p.uid);
      return { id: p.uid, pos: p.pos, tone: seatTone(pl?.seat ?? 0), label: pl?.name ?? 'Player' };
    });
  const racerPlayers = list.map((p) => playerOf(room, p.uid));
  const connected = racerPlayers.filter((p) => p?.online).length;

  const timeLeft = started ? room.endAt - now : room.startAt - now;
  const s = room.settings;

  const finishedEarly = !!session && session.finishedAt !== null && now < room.endAt;
  let status: string | null = null;
  if (finishedEarly) status = 'Finished! Waiting for the others…';
  else if (now >= room.endAt) status = 'Time! Waiting for the results…';
  else if (!session) status = 'You joined during this race. Watch this one, you are in the next.';
  else if (!started) status = 'Get ready. Same text for everyone, the clock starts at zero.';

  return (
    <Stage label="Friend race" className="race">
      <input
        ref={inputRef}
        className="race__input"
        aria-label="Typing input"
        value=""
        onChange={() => undefined}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      <div className="race__top">
        <div className="race__info">
          <Logo size={44} glow="soft" />
          <span>
            Room <b className="race__code">{room.code}</b> · {DIFFICULTY_LABEL[s.difficulty]} · {s.duration}s · race {room.raceNo}
          </span>
        </div>
        <div className="race__timer" aria-live="off">
          <span className="race__timer-label">{started ? 'TIME LEFT' : 'STARTS IN'}</span>
          <span className={cx('race__timer-val', !started && 'race__timer-val--count')}>
            {started ? clock(timeLeft) : Math.max(1, Math.ceil(timeLeft / 1000))}
          </span>
        </div>
      </div>

      <div className="race-lanes" aria-label="Race positions">
        {ordered.map((p, i) => {
          const pl = playerOf(room, p.uid);
          const tone = seatTone(pl?.seat ?? 0);
          const name = `${pl?.name ?? 'Player'}${p.uid === uid ? ' · you' : ''}`;
          return (
            <div className="race-lane" key={p.uid}>
              <span className={`race-lane__place tone-${tone}`}>{placeLabel(i + 1)}</span>
              <span className={`race-lane__name tone-${tone}`}>{name}</span>
              <BarProgress value={laneFill(p.correct, s.duration, room.text.length)} tone={tone} label={`${pl?.name ?? 'Player'} progress`} />
              <span className="race-lane__wpm">{Math.round(p.wpm)} wpm</span>
            </div>
          );
        })}
      </div>

      {status && (
        <div className={cx('race__status', (finishedEarly || now >= room.endAt) && 'race__status--over')} role="status">
          {status}
        </div>
      )}

      <div className="race__text" onMouseDown={() => inputRef.current?.focus()} onContextMenu={(e) => e.preventDefault()}>
        <RaceText
          ref={textRef}
          text={room.text}
          pos={session?.pos ?? 0}
          wrong={session?.wrongPositions() ?? []}
          error={errorAt !== null}
          idle={!started}
          others={others}
          showMe={!!session}
        />
        {session && !over && !windowFocused && (
          <button
            type="button"
            className="race__focus"
            onClick={() => {
              inputRef.current?.focus();
              setWindowFocused(true);
            }}
          >
            Click here to focus
          </button>
        )}
      </div>

      <div className="race__foot">
        <span className="race__foot-left">
          <span className={connected === list.length ? 'race__conn' : 'race__conn race__conn--warn'}>
            ● {connected === list.length ? `all ${list.length} connected` : `${connected} of ${list.length} connected`}
          </span>
          <span>same text for everyone</span>
        </span>
        <span>If someone drops out, the race keeps going for the rest</span>
      </div>
    </Stage>
  );
}
