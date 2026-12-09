import { serverNow } from '../../firebase/clock';
import { writeProgress } from '../../realtime/rooms';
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
import { RaceText, type OtherCaret } from '../components/RaceText';
import { useCountdownBeeps } from '../components/useCountdownBeeps';
import { FocusOverlay, TypingInput, useRaceTyping } from '../components/useRaceTyping';
import { DIFFICULTY_LABEL } from '../solo/labels';

/** Players whose screen sees the countdown this late can still race (slow connection). */
const LATE_JOIN_MS = 3000;

export function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Screen 07 – the synced race. Typing starts for everyone at the server time `startAt`. */
export function Race({ room, uid }: { room: Room; uid: string }) {
  const race = useRaceTyping({
    text: room.text,
    durationMs: room.settings.duration * 1000,
    startAt: room.startAt,
    // refreshed mid-race (my progress exists) or joined late: watch this one
    canRace:
      !room.progress.some((p) => p.uid === uid && p.race === room.raceNo) && serverNow() < room.startAt + LATE_JOIN_MS,
    write: (p) => void writeProgress(room.code, uid, { race: room.raceNo, ...p }).catch(() => undefined),
  });
  const { session, now, started } = race;
  useCountdownBeeps(room.startAt, !!session);

  // lanes: my numbers come from the local session (instant), the others' from the database
  const mine = session
    ? { correct: session.correct, pos: session.pos, wpm: session.live(now).wpm, acc: session.live(now).acc }
    : null;
  const list: RoomProgress[] = racers(room).map((p) => (p.uid === uid && mine ? { ...p, ...mine } : p));
  if (mine && !list.some((p) => p.uid === uid)) {
    list.push({ uid, race: room.raceNo, keys: 0, goodKeys: 0, finishedAt: null, final: false, ...mine });
  }
  const ordered = liveOrder(list);
  const others: OtherCaret[] = list
    .filter((p) => p.uid !== uid)
    .map((p) => {
      const pl = playerOf(room, p.uid);
      return { id: p.uid, pos: p.pos, tone: seatTone(pl?.seat ?? 0), label: pl?.name ?? 'Player' };
    });
  const connected = list.filter((p) => playerOf(room, p.uid)?.online).length;

  const timeLeft = started ? room.endAt - now : room.startAt - now;
  const s = room.settings;

  const finishedEarly = !!session && session.finishedAt !== null && now < room.endAt;
  const timeUp = now >= room.endAt;
  let status: string | null = null;
  if (finishedEarly) status = 'Finished! Waiting for the others…';
  else if (timeUp) status = 'Time! Waiting for the results…';
  else if (!session) status = 'You joined during this race. Watch this one, you are in the next.';
  else if (!started) status = 'Get ready. Same text for everyone, the clock starts at zero.';

  return (
    <Stage label="Friend race" className="race">
      <TypingInput inputRef={race.inputRef} />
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
            {started ? clockText(timeLeft) : Math.max(1, Math.ceil(timeLeft / 1000))}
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
        <div className={cx('race__status', (finishedEarly || timeUp) && 'race__status--over')} role="status">
          {status}
        </div>
      )}

      <div className="race__text" onMouseDown={race.refocus} onContextMenu={(e) => e.preventDefault()}>
        <RaceText
          ref={race.textRef}
          text={room.text}
          pos={session?.pos ?? 0}
          wrong={session?.wrongPositions() ?? []}
          error={race.error}
          idle={!started}
          others={others}
          showMe={!!session}
        />
        <FocusOverlay race={race} />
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
