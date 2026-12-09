import { serverNow } from '../../firebase/clock';
import {
  duelLabel,
  nextRoundName,
  otherSeat,
  progressOf,
  sideOf,
  type Live,
  type Seat,
} from '../../cup/live';
import { scoreFrom } from '../../engine/metrics';
import { writeLiveProgress } from '../../realtime/live';
import { laneFill } from '../../rooms/room';
import { BarProgress, ButtonLink, Dot, Icon, Logo, Ring, Stage, cx } from '../../ui';
import { RaceText } from '../components/RaceText';
import { Celebrate } from '../components/Celebrate';
import { useCountdownBeeps } from '../components/useCountdownBeeps';
import { FocusOverlay, TypingInput, useRaceTyping } from '../components/useRaceTyping';
import { clockText } from '../friend/Race';
import { useServerNow } from '../../firebase/hooks';
import { DIFFICULTY_LABEL, LANG_LABEL } from '../solo/labels';
import { CupTop } from './StationTop';

const LATE_JOIN_MS = 3000;
const tone = (s: Seat) => (s === 'A' ? 'cyan' : 'purple');
/** names in big type: the fill colour (purple text uses the brighter fill like the design) */
const nameTone = (s: Seat) => (s === 'A' ? 'tone-cyan' : 'tone-purple-fill');

interface ScreenProps {
  live: Live;
  seat: Seat;
}

/** Big name that still fits its column. */
function nameSize(name: string, max: number, width: number): number {
  return Math.round(Math.min(max, width / (Math.max(1, name.length) * 0.48)));
}

// ---- 11 · match ready --------------------------------------------------------------------

function Road({ live }: { live: Live }) {
  const steps = live.road;
  const tags = ['NOW', 'NEXT', 'THEN'];
  return (
    <div className="ready-card">
      <div className="ready-card__label">ROAD TO THE CUP</div>
      <div className="road">
        {steps.map((r, i) => (
          <div key={r} className="road__item">
            {i > 0 && <span className="road__line" aria-hidden="true" />}
            <div className={cx('road__step', i === 0 && 'road__step--now')}>
              <div className="road__tag">{tags[Math.min(i, 2)]}</div>
              <div className="road__name">{r.toUpperCase()}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="ready-card__note">
        Win {steps.length} duel{steps.length === 1 ? '' : 's'} to lift the cup.{' '}
        {steps.length > 1 && (live.drawNext ? 'Next opponent is drawn at random.' : 'You play the next free winner.')}
      </div>
    </div>
  );
}

/** Screen 11 – names, settings, rules, road to the cup. */
export function MatchReady({ live, seat }: ScreenProps) {
  const other = otherSeat(seat);
  return (
    <Stage
      label="Match ready"
      className="duel-ready"
      backdrop={
        <>
          <div className={`duel-ready__glow duel-ready__glow--left duel-ready__glow--${seat}`} />
          <div className={`duel-ready__glow duel-ready__glow--right duel-ready__glow--${other}`} />
        </>
      }
    >
      <CupTop seat={seat} cupName={live.cupName} cupSize={live.cupSize} />
      <div className="duel-ready__label">{duelLabel(live)}</div>
      <div className="duel-ready__vs">
        <div className="duel-ready__side duel-ready__side--me">
          <div className={`duel-ready__tag tone-${tone(seat)}`}>YOU · LAPTOP {seat}</div>
          <div className={cx('duel-ready__name', nameTone(seat))} style={{ fontSize: nameSize(live.names[seat], 150, 560) }}>
            {live.names[seat]}
          </div>
        </div>
        <div className="duel-ready__x">VS</div>
        <div className="duel-ready__side">
          <div className={`duel-ready__tag tone-${tone(other)}`}>LAPTOP {other}</div>
          <div className={cx('duel-ready__name', nameTone(other))} style={{ fontSize: nameSize(live.names[other], 150, 560) }}>
            {live.names[other]}
          </div>
        </div>
      </div>
      <div className="duel-ready__mid">
        <div className="duel-ready__chips">
          <span>{DIFFICULTY_LABEL[live.difficulty]}</span>
          <span>{live.duration} seconds</span>
          <span>{LANG_LABEL[live.lang]}</span>
        </div>
        <div className="duel-ready__hint">
          <Dot tone="teal" size={12} pulse /> Hands on the keyboard. The admin will start the duel.
        </div>
      </div>
      <div className="duel-ready__cards">
        <div className="ready-card">
          <div className="ready-card__label">RULES</div>
          <div className="ready-rule">
            <b>01</b>
            <span>
              You both type the <b>same text</b> at the same moment.
            </span>
          </div>
          <div className="ready-rule">
            <b>02</b>
            <span>
              Wrong letter? It turns <b>red</b>. Fix it with Backspace, or keep going.
            </span>
          </div>
          <div className="ready-rule">
            <b>03</b>
            <span>
              Score = <b>speed × accuracy</b>. Higher score wins.
            </span>
          </div>
        </div>
        {live.mode === 'cup' && live.road.length > 0 ? (
          <Road live={live} />
        ) : (
          <div className="ready-card">
            <div className="ready-card__label">TEST DUEL</div>
            <div className="ready-card__big">Checking both laptops</div>
            <div className="ready-card__note">A short race to test the keyboards and the clock. It never goes into the bracket.</div>
          </div>
        )}
      </div>
    </Stage>
  );
}

// ---- 12 · countdown ----------------------------------------------------------------------

/** Screen 12 – 3-2-1 in the ring (both laptops count down to the same server time). */
export function Countdown({ live, seat }: ScreenProps) {
  const now = useServerNow(100);
  const n = Math.max(1, Math.ceil((live.startAt - now) / 1000));
  useCountdownBeeps(live.startAt);
  const other = otherSeat(seat);
  return (
    <Stage label="Countdown" className="countdown" backdrop={<div className="countdown__glow" />}>
      <Ring size={700} inner={64} spin className="countdown__ring" style={{ animationDuration: '3s' }} />
      <div className="countdown__box" aria-live="assertive">
        <div className="countdown__label">STARTS IN</div>
        <div className="countdown__n">{n}</div>
        <div className="countdown__sub">both laptops · same moment</div>
      </div>
      <div className="countdown__side">
        <div className={`countdown__tag tone-${tone(seat)}`}>YOU</div>
        <div className={cx('countdown__name', nameTone(seat))}>{live.names[seat]}</div>
      </div>
      <div className="countdown__side countdown__side--right">
        <div className={`countdown__tag tone-${tone(other)}`}>OPPONENT</div>
        <div className={cx('countdown__name', nameTone(other))}>{live.names[other]}</div>
      </div>
      <div className="countdown__foot">{duelLabel(live)} · fingers on F and J</div>
    </Stage>
  );
}

// ---- 13 · duel ---------------------------------------------------------------------------

function Stats({ wpm, acc }: { wpm: number; acc: number }) {
  return (
    <div className="duel-bar__stats">
      <span>
        <b>{Math.round(wpm)}</b> wpm
      </span>
      <span>
        <b>{Math.round(acc)}%</b>
      </span>
    </div>
  );
}

/** Screen 13 – the duel, with the opponent's caret on the same text. */
export function Duel({ live, seat }: ScreenProps) {
  const other = otherSeat(seat);
  const race = useRaceTyping({
    text: live.text,
    durationMs: live.duration * 1000,
    startAt: live.startAt,
    canRace: !progressOf(live, seat) && serverNow() < live.startAt + LATE_JOIN_MS,
    write: (p) => void writeLiveProgress(seat, { race: live.runId, ...p }).catch(() => undefined),
  });
  const { session, now } = race;
  const meLive = session ? session.live(now) : null;
  const mine = meLive
    ? { wpm: meLive.wpm, acc: meLive.acc, correct: session?.correct ?? 0 }
    : (() => {
        const p = progressOf(live, seat);
        return { wpm: p?.wpm ?? 0, acc: p?.acc ?? 100, correct: p?.correct ?? 0 };
      })();
  const opp = progressOf(live, other);
  const oppSide = { wpm: opp?.wpm ?? 0, acc: opp?.acc ?? 100, correct: opp?.correct ?? 0 };
  const lead = scoreFrom(mine.wpm, mine.acc) - sideOf(opp).score;
  const timeLeft = live.endAt - now;
  const roundShort = live.mode === 'cup' && live.roundName ? live.roundName.toUpperCase() : 'TEST DUEL';
  const timeUp = now >= live.endAt;
  const finished = !!session && session.finishedAt !== null && !timeUp;

  return (
    <Stage label="Duel" className="duel">
      <TypingInput inputRef={race.inputRef} />
      <div className="duel-bar">
        <div className="duel-bar__side">
          <div className={cx('duel-bar__name', nameTone(seat))}>{live.names[seat]}</div>
          <Stats wpm={mine.wpm} acc={mine.acc} />
          {lead > 0 && <span className={`duel-bar__lead duel-bar__lead--${tone(seat)}`}>LEADING</span>}
        </div>
        <div className="duel-bar__clock">
          <div className="duel-bar__time">{clockText(timeLeft)}</div>
          <div className="duel-bar__round">{roundShort}</div>
        </div>
        <div className="duel-bar__side duel-bar__side--right">
          {lead < 0 && <span className={`duel-bar__lead duel-bar__lead--${tone(other)}`}>LEADING</span>}
          <Stats wpm={oppSide.wpm} acc={oppSide.acc} />
          <div className={cx('duel-bar__name', nameTone(other))}>{live.names[other]}</div>
        </div>
      </div>

      <div className="duel-lanes">
        <div className="duel-lane">
          <span className={`tone-${tone(seat)}`}>YOU</span>
          <BarProgress value={laneFill(mine.correct, live.duration, live.text.length)} tone={tone(seat)} height={26} label="Your progress" />
        </div>
        <div className="duel-lane">
          <span className={`tone-${tone(other)} duel-lane__name`}>{live.names[other].toUpperCase()}</span>
          <BarProgress
            value={laneFill(oppSide.correct, live.duration, live.text.length)}
            tone={tone(other)}
            height={26}
            label={`${live.names[other]} progress`}
          />
        </div>
      </div>

      <div className="duel__text" onMouseDown={race.refocus} onContextMenu={(e) => e.preventDefault()}>
        <RaceText
          ref={race.textRef}
          text={live.text}
          pos={session?.pos ?? 0}
          wrong={session?.wrongPositions() ?? []}
          error={race.error}
          others={opp ? [{ id: other, pos: opp.pos, tone: tone(other), label: live.names[other] }] : []}
          showMe={!!session}
        />
        <FocusOverlay race={race} />
      </div>

      {(timeUp || finished || !session) && (
        <div className="duel__status" role="status">
          {finished
            ? 'Finished! Waiting for the other laptop…'
            : timeUp
              ? 'Time! Waiting for the result…'
              : 'This laptop reloaded during the duel. The admin can restart it.'}
        </div>
      )}

      <div className="duel__legend">
        <span>
          <span className={`legend-bar legend-bar--${tone(seat)}`} />
          your cursor
        </span>
        <span>
          <span className={`legend-bar legend-bar--${tone(other)}`} />
          where {live.names[other]} is right now
        </span>
        <span>same text on both laptops</span>
      </div>
      <Logo size={48} decorative className="duel__logo" />
    </Stage>
  );
}

// ---- 14 / 15 · result --------------------------------------------------------------------

function roundPlural(roundName: string): string {
  return `${roundName.toLowerCase()}s`;
}

function ScoreCard({ name, side, winner, diff, seat }: { name: string; side: ReturnType<typeof sideOf>; winner: boolean; diff: number; seat: Seat }) {
  return (
    <div className={cx('score-card', winner && `score-card--win score-card--win-${tone(seat)}`)}>
      <div className="score-card__head">
        <span className={cx('score-card__name', !winner && 'score-card__name--dim')}>{name}</span>
        <span className={cx('score-card__tag', winner && `tone-${tone(seat)}`)}>{winner ? 'WINNER' : diff > 0 ? `−${diff}` : 'TIE'}</span>
      </div>
      <div className={cx('score-card__score', seat === 'A' ? 'tone-cyan' : 'tone-purple')}>{side.score}</div>
      <div className="score-card__stats">
        {Math.round(side.wpm)} wpm · {Math.round(side.acc)}% accuracy
      </div>
    </div>
  );
}

/** Screens 14 (you win), 15 (knocked out) and a tie screen. */
export function DuelResult({ live, seat }: ScreenProps) {
  const res = live.results;
  if (!res) return null;
  const other = otherSeat(seat);
  const me = res[seat];
  const them = res[other];
  const diff = Math.abs(me.score - them.score);
  const label = duelLabel(live);
  const test = live.mode === 'test';

  if (res.winner === seat || res.tie) {
    const next = nextRoundName(live);
    const title = res.tie ? "It's a tie" : 'You win!';
    const sub = res.tie
      ? `Same score, ${me.score}–${them.score}. The admin starts a rematch.`
      : test
        ? 'Test duel won. Both laptops work.'
        : next
          ? null
          : `${live.names[seat]} wins the cup!`;
    return (
      <Stage
        label={res.tie ? 'Tie' : 'You win'}
        className="win"
        backdrop={
          <>
            <Ring size={1000} inner={66} className="win__ring" />
            <span className="win__bit" style={{ left: 'calc(180px + var(--gx))', top: 120, width: 18, height: 18, background: 'var(--purple)' }} />
            <span className="win__bit" style={{ left: 'calc(1210px + var(--gx))', top: 90, width: 14, height: 14, background: 'var(--cyan)' }} />
            <span className="win__bit" style={{ left: 'calc(1120px + var(--gx))', top: 300, width: 6, height: 80, background: 'var(--ice)' }} />
            <span className="win__bit" style={{ left: 'calc(280px + var(--gx))', top: 280, width: 6, height: 110, background: 'var(--cyan)' }} />
            <span className="win__bit" style={{ left: 'calc(300px + var(--gx))', top: 330, width: 6, height: 60, background: 'var(--teal)' }} />
          </>
        }
      >
        <div className="win__head">
          <div className="win__label">{label}</div>
          <h1 className={cx('win__title', res.tie ? 'tone-ice' : nameTone(seat))}>{title}</h1>
          <div className="win__sub">
            {sub ?? (
              <>
                {live.names[seat]} is through to the <span className={`tone-${tone(seat)}`}>{next}</span>
              </>
            )}
          </div>
        </div>
        <div className="win__cards">
          <ScoreCard name={live.names[seat]} side={me} winner={!res.tie} diff={0} seat={seat} />
          <ScoreCard name={live.names[other]} side={them} winner={false} diff={res.tie ? 0 : diff} seat={other} />
        </div>
        {!test && !res.tie && live.road.length > 1 && (
          <div className="win__road">
            {live.road.map((r, i) => (
              <span key={r} className="win__road-item">
                {i > 0 && <span className={cx('win__road-line', i === 1 && 'win__road-line--on')} aria-hidden="true" />}
                <span className={cx('win__chip', i === 0 && 'win__chip--done', i === 1 && 'win__chip--next')}>
                  {i === 0 && <Icon name="check" size={15} strokeWidth={3} />}
                  {r}
                  {i === 1 && ' · next'}
                </span>
              </span>
            ))}
          </div>
        )}
        {!res.tie && <Celebrate id={`duel-${live.runId}-${seat}`} />}
        <div className="win__note">
          {res.tie
            ? 'Stay at the keyboard. Same text length, new text.'
            : test
              ? 'This was a test duel. Nothing goes into the bracket.'
              : next
                ? live.drawNext
                  ? `Stay close! Your next opponent is drawn at random when all ${roundPlural(live.roundName)} are done.`
                  : 'Stay close! You play the next winner who is free.'
                : 'Congratulations!'}
        </div>
      </Stage>
    );
  }

  // knocked out
  const winnerName = live.names[other];
  return (
    <Stage
      label="Knocked out"
      className="gg"
      backdrop={
        <>
          <div className="gg__glow" />
          <div className="gg__decor" aria-hidden="true">
            <span style={{ width: 6, height: 120, background: 'var(--purple)' }} />
            <span style={{ width: 6, height: 70, background: 'var(--ice)' }} />
            <span style={{ width: 16, height: 16, background: 'var(--cyan)' }} />
          </div>
        </>
      }
    >
      <CupTop seat={seat} cupName={live.cupName} cupSize={0} />
      <div className="gg__head">
        <div className="win__label">{label}</div>
        <h1 className="gg__title" style={{ fontSize: nameSize(`GG, ${live.names[seat]}`, 200, 1300) }}>
          GG, {live.names[seat]}
        </h1>
        <div className="gg__sub">
          {diff <= 10 ? 'Close one. ' : ''}
          {winnerName} was {diff} point{diff === 1 ? '' : 's'} ahead.
        </div>
      </div>
      <div className="gg__stats">
        <div>
          <div className="gg__val">{Math.round(me.wpm)}</div>
          <div className="gg__lbl">WPM</div>
        </div>
        <div>
          <div className="gg__val">{Math.round(me.acc)}%</div>
          <div className="gg__lbl">ACCURACY</div>
        </div>
        <div>
          <div className="gg__val tone-purple">{me.score}</div>
          <div className="gg__lbl">SCORE</div>
        </div>
      </div>
      <div className="gg__actions">
        <ButtonLink to="/solo" tone="purple" size="lg" icon="arrowRight" className="gg__cta">
          Practise in solo mode
        </ButtonLink>
        <div className="gg__thanks">
          {test ? 'This was a test duel. Nothing goes into the bracket.' : 'Thanks for playing at DAY X. Cheer for the next duel!'}
        </div>
      </div>
    </Stage>
  );
}

// ---- 16 · champion -----------------------------------------------------------------------

/** Screen 16 – after the final, both laptops celebrate the champion and their path. */
export function Champion({ live }: { live: Live }) {
  const champ = live.champion;
  if (!champ) return null;
  return (
    <Stage
      label="Champion"
      className="champ"
      backdrop={
        <>
          <div className="champ__glow" />
          <span className="win__bit" style={{ left: 'calc(260px + var(--gx))', top: 160, width: 18, height: 18, background: 'var(--purple)' }} />
          <span className="win__bit" style={{ left: 'calc(1150px + var(--gx))', top: 120, width: 14, height: 14, background: 'var(--cyan)' }} />
          <span className="win__bit" style={{ left: 'calc(330px + var(--gx))', top: 260, width: 6, height: 120, background: 'var(--cyan)' }} />
          <span className="win__bit" style={{ left: 'calc(1090px + var(--gx))', top: 240, width: 6, height: 90, background: 'var(--ice)' }} />
          <span className="win__bit" style={{ left: 'calc(1106px + var(--gx))', top: 290, width: 6, height: 40, background: 'var(--teal)' }} />
        </>
      }
    >
      <Celebrate id={`champion-${live.runId}`} />
      <Ring size={500} inner={64} spin className="champ__ring" style={{ animationDuration: '14s' }} />
      <Logo size={250} className="champ__logo" />
      <div className="champ__head">
        <div className="champ__label">{(live.cupName || 'DAY X Cup').toUpperCase()} · CHAMPION</div>
        <h1 className="champ__name" style={{ fontSize: nameSize(champ.name, 170, 1300) }}>
          {champ.name}
        </h1>
      </div>
      <div className="champ__path" style={{ gridTemplateColumns: `repeat(${Math.max(1, champ.path.length)}, minmax(0, 1fr))` }}>
        {champ.path.map((p, i) => (
          <div key={`${p.roundName}-${i}`} className={cx('champ__step', i === champ.path.length - 1 && 'champ__step--final')}>
            <div className="champ__round">{p.roundName.toUpperCase()}</div>
            <div className="champ__beat">
              {p.opponent ? (
                <>
                  beat {p.opponent}{' '}
                  <span className="tone-cyan">
                    {p.score}–{p.oppScore}
                  </span>
                </>
              ) : (
                'free pass'
              )}
            </div>
          </div>
        ))}
      </div>
    </Stage>
  );
}
