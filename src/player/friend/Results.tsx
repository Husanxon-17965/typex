import { setPhase, setPlayerFlags } from '../../realtime/rooms';
import { useBackgroundMusic } from '../../lib/music';
import { playerOf, rematchState, seatTone, seriesEntries, type Room, type RoomResult } from '../../rooms/room';
import { Button, Icon, Logo, Stage, buttonClass, cx } from '../../ui';
import { Celebrate } from '../components/Celebrate';

/** Podium column order: 2nd, 1st, 3rd (fewer players: just those). */
function podiumOrder(results: ReadonlyArray<RoomResult>): Array<{ r: RoomResult; rank: number }> {
  const top = results.slice(0, 3).map((r, i) => ({ r, rank: i }));
  if (top.length === 1) return top;
  const [first, second, third] = top;
  return [second, first, third].filter((x): x is { r: RoomResult; rank: number } => x !== undefined);
}

const HEIGHTS = [250, 190, 140];

/** Big headline that still fits one line for long names. */
function titleSize(text: string): number {
  return Math.round(Math.min(150, 1300 / (Math.max(1, text.length) * 0.5)));
}

interface ResultsProps {
  room: Room;
  uid: string;
  onLeave: () => void;
  /** Leave the room and go to the home screen. */
  onHome: () => void;
}

/** Screen 08 – podium, series, rematch. */
export function Results({ room, uid, onLeave, onHome }: ResultsProps) {
  useBackgroundMusic();
  const results = room.results;
  const winners = results.filter((r) => r.place === 1);
  const tie = winners.length > 1;
  const winner = winners[0];
  const winTone = seatTone(winner?.seat ?? 0);
  const headline = tie ? "It's a tie" : `${winner?.name ?? 'Nobody'} wins`;
  const me = playerOf(room, uid);
  const isHost = room.hostUid === uid;
  const rematch = rematchState(room);
  const series = seriesEntries(room);
  const fourth = results.slice(3);
  const iWon = results.length > 1 && results.some((r) => r.uid === uid && r.place === 1);

  return (
    <Stage
      label="Friend race result"
      className="results"
      backdrop={
        <>
          <div className="results__glow" />
          <span className="results__bit" style={{ left: 'calc(230px + var(--gx))', top: 150, width: 16, height: 16, background: 'var(--purple)' }} />
          <span className="results__bit" style={{ left: 'calc(1180px + var(--gx))', top: 130, width: 14, height: 14, background: 'var(--cyan)' }} />
          <span className="results__bit" style={{ left: 'calc(1210px + var(--gx))', top: 210, width: 6, height: 90, background: 'var(--teal)' }} />
          <span className="results__bit" style={{ left: 'calc(300px + var(--gx))', top: 220, width: 6, height: 110, background: 'var(--ice)' }} />
        </>
      }
    >
      <div className="race__top">
        <div className="race__info">
          <button type="button" className="back-pill" onClick={onHome}>
            <Icon name="home" size={16} strokeWidth={2} />
            Home
          </button>
          <Logo size={44} glow="soft" />
          <span>
            Room <b className="race__code">{room.code}</b> · race {room.raceNo} finished
          </span>
        </div>
        {series.length > 1 && (
          <span className="results__series">
            Series:{' '}
            {series.map((s, i) => (
              <span key={s.uid}>
                {i > 0 && ' · '}
                <b className={`tone-${seatTone(s.seat)}`}>
                  {s.name} {s.wins}
                </b>
              </span>
            ))}
          </span>
        )}
      </div>

      <div className="results__head">
        <div className="results__eyebrow">{tie ? `RACE ${room.raceNo} · SHARED FIRST PLACE` : `WINNER OF RACE ${room.raceNo}`}</div>
        <h1 className={`results__title tone-${tie ? 'ice' : winTone}`} style={{ fontSize: titleSize(headline) }}>
          {headline}
        </h1>
      </div>

      <div className={cx('podium', `podium--${Math.min(3, results.length)}`)}>
        {podiumOrder(results).map(({ r, rank }) => {
          const tone = seatTone(r.seat);
          return (
            <div className="podium__col" key={r.uid}>
              <div className="podium__who">
                <div className={cx('podium__name', `tone-${tone}`, rank === 0 && 'podium__name--first')}>{r.name}</div>
                <div className={cx('podium__stats', rank === 0 && 'podium__stats--first')}>
                  {Math.round(r.wpm)} wpm · {Math.round(r.acc)}%
                </div>
              </div>
              <div className={`podium__block podium__block--${tone}`} style={{ height: HEIGHTS[rank] }}>
                <span className={cx('podium__place', rank === 0 && 'podium__place--first')}>{r.place}</span>
                <span className="podium__score">score {r.score}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="podium__floor" aria-hidden="true" />
      {fourth.length > 0 && (
        <div className="results__rest">
          {fourth.map((r) => (
            <span key={r.uid}>
              {r.place}th · <b className={`tone-${seatTone(r.seat)}`}>{r.name}</b> · {Math.round(r.wpm)} wpm · {Math.round(r.acc)}% · score {r.score}
            </span>
          ))}
        </div>
      )}

      <div className="results__actions">
        <button
          type="button"
          className={buttonClass({ tone: 'teal', size: 'lg', align: 'between', className: 'results__rematch' })}
          aria-pressed={!!me?.wantsRematch}
          onClick={() => void setPlayerFlags(room.code, uid, { wantsRematch: !me?.wantsRematch }).catch(() => undefined)}
        >
          <span>{me?.wantsRematch ? 'Waiting for the others' : 'Rematch'}</span>
          <span className="results__rematch-count">
            {rematch.ready} of {rematch.total} want it
          </span>
        </button>
        <Button
          tone="teal"
          variant="outline"
          size="lg"
          className="results__btn"
          disabled={!isHost}
          title={isHost ? undefined : 'Only the host can change settings'}
          onClick={() => void setPhase(room.code, 'lobby').catch(() => undefined)}
        >
          Change settings
        </Button>
        <Button tone="neutral" variant="outline" size="lg" className="results__btn" onClick={onLeave}>
          Leave
        </Button>
      </div>
      {iWon && <Celebrate id={`room-${room.code}-${room.raceNo}`} />}
      <div className="results__note">
        {isHost
          ? 'Rematch uses a new text with the same settings. It starts when everyone taps Rematch.'
          : 'Rematch uses a new text with the same settings. It starts when everyone taps Rematch. Only the host can change settings.'}
      </div>
    </Stage>
  );
}
