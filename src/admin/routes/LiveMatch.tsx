import { useState } from 'react';
import {
  duelLabel,
  progressOf,
  scoreLead,
  sideOf,
  type DuelSide,
  type Live,
  type Seat,
  type Station,
} from '../../cup/live';
import { useServerNow } from '../../firebase/hooks';
import { useActiveCup, useCupLog, useLive, useStations } from '../../realtime/hooks';
import { loadDuel, startDuel, testDuelSetup } from '../../realtime/live';
import { endLiveDuel, loadCupMatch, releaseLiveMatch } from '../../realtime/cups';
import { matchLabel, nextQueued } from '../../cup/bracket';
import { useNavigate } from 'react-router-dom';
import { laneFill } from '../../rooms/room';
import { BarProgress, Button, Dot, cx } from '../../ui';
import { DIFFICULTY_LABEL } from '../../player/solo/labels';
import './LiveMatch.css';
import { reportError } from '../components/ErrorToast';

function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface CardProps {
  live: Live;
  seat: Seat;
  side: DuelSide;
  station: Station | undefined;
  /** pill on the right: "+5 AHEAD", "WINNER", … */
  pill: string | null;
  highlight: boolean;
}

function SeatCard({ live, seat, side, station, pill, highlight }: CardProps) {
  const tone = seat === 'A' ? 'cyan' : 'purple';
  const waiting = live.phase === 'ready';
  return (
    <div className={cx('lv-card', highlight && `lv-card--hl lv-card--hl-${tone}`)}>
      <div className="lv-card__head">
        <span className={`lv-card__seat lv-tone-${tone}`}>LAPTOP {seat}</span>
        {pill ? (
          <span className={`lv-card__pill lv-card__pill--${tone}`}>{pill}</span>
        ) : (
          <span className={cx('lv-card__conn', !station?.online && 'lv-card__conn--off')}>
            <Dot tone={station?.online ? 'off' : 'alert'} size={7} /> {station?.online ? 'connected' : 'offline'}
          </span>
        )}
      </div>
      <div className="lv-card__name">{live.names[seat]}</div>
      <BarProgress value={laneFill(side.correct, live.duration, live.text.length || 1)} tone={tone} label={`${live.names[seat]} progress`} />
      <div className="lv-card__stats">
        <div>
          <div className="lv-card__val">{waiting ? '–' : Math.round(side.wpm)}</div>
          <div className="lv-card__lbl">WPM</div>
        </div>
        <div>
          <div className="lv-card__val">{waiting ? '–' : `${Math.round(side.acc)}%`}</div>
          <div className="lv-card__lbl">ACC</div>
        </div>
        <div>
          <div className={`lv-card__val lv-tone-${tone}`}>{waiting ? '–' : side.score}</div>
          <div className="lv-card__lbl">SCORE</div>
        </div>
      </div>
    </div>
  );
}

function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function Aside({ live }: { live: Live | null }) {
  const cup = useActiveCup();
  const log = useCupLog(cup?.id ?? null);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const laptopsBusy = !!live && (live.phase === 'ready' || live.phase === 'countdown' || live.phase === 'running');
  const next = cup ? nextQueued(cup) : null;
  const loadTest = () => {
    setBusy(true);
    void releaseLiveMatch(live)
      .then(() => loadDuel(testDuelSetup()))
      .catch(reportError)
      .finally(() => setBusy(false));
  };
  return (
    <aside className="lv-aside">
      <div className="lv-box">
        <div className="lv-box__label">UP NEXT</div>
        {cup && next ? (
          <>
            <div className="lv-box__title">
              {next.a} vs {next.b}
            </div>
            <div className="lv-box__text">
              {matchLabel(cup.size, next)} · {DIFFICULTY_LABEL[cup.difficulty]} · {cup.duration}s
            </div>
            <Button
              tone="cyan"
              size="md"
              block
              leadingIcon="play"
              disabled={laptopsBusy || busy}
              onClick={() => {
                setBusy(true);
                void loadCupMatch(cup, next, live)
                  .catch(reportError)
                  .finally(() => setBusy(false));
              }}
            >
              Start next duel
            </Button>
            <div className="lv-box__hint">{laptopsBusy ? 'Unlocks when this duel ends' : 'Loads it on both laptops'}</div>
          </>
        ) : cup ? (
          <>
            <div className="lv-box__title">{cup.champion ? 'Cup finished' : 'Nothing queued'}</div>
            <div className="lv-box__text">
              {cup.champion ? `${cup.champion} won ${cup.name}.` : 'Add duels on the Bracket page, or draw the next round.'}
            </div>
            {!cup.champion && (
              <Button tone="cyan" variant="outline" size="md" block onClick={() => navigate('/bracket')}>
                Open bracket
              </Button>
            )}
          </>
        ) : (
          <>
            <div className="lv-box__title">No cup yet</div>
            <div className="lv-box__text">Create a cup and add duels on the Bracket page. They queue up here.</div>
          </>
        )}
        <button type="button" className="lv-box__test" disabled={laptopsBusy || busy} onClick={loadTest}>
          Load a test duel instead
        </button>
      </div>
      <div className="lv-box lv-box--grow">
        <div className="lv-box__label">ACTIVITY</div>
        {log.length === 0 ? (
          <div className="lv-box__text">No activity yet. Cup results and duels show here.</div>
        ) : (
          <ul className="lv-log">
            {log.map((e) => (
              <li key={e.id}>
                <span className="lv-log__time">{hhmm(e.at)}</span>
                <span>
                  {e.hl && <b className="lv-tone-cyan">{e.hl}</b>}
                  {e.text}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

/** Screen 20 – control the duel on the stand laptops. */
export function LiveMatch() {
  const live = useLive();
  const stations = useStations();
  const now = useServerNow(250);
  const [busy, setBusy] = useState(false);
  const act = (fn: () => Promise<void>) => {
    setBusy(true);
    void fn()
      .catch(reportError)
      .finally(() => setBusy(false));
  };

  if (!live || live.phase === 'idle') {
    return (
      <div className="lv">
        <div className="lv-main">
          <div className="admin-head">
            <div className="admin-head__eyebrow">Live match</div>
            <h1 className="admin-head__title">No duel running</h1>
          </div>
          <div className="lv-ctrl">
            <div className="lv-ctrl__text">
              Load a test duel to check both laptops, or start a cup duel from the Bracket page.
              <br />
              <span className="lv-ctrl__dim">
                Laptops: A {stations.A?.online ? 'online' : 'offline'} · B {stations.B?.online ? 'online' : 'offline'}
              </span>
            </div>
            <Button tone="cyan" size="md" leadingIcon="play" disabled={busy} onClick={() => act(() => loadDuel(testDuelSetup()))}>
              Load test duel
            </Button>
          </div>
        </div>
        <Aside live={live} />
      </div>
    );
  }

  const running = live.phase === 'countdown' || live.phase === 'running';
  const before = running && now < live.startAt;
  const res = live.phase === 'results' ? live.results : null;
  const sides: Record<Seat, DuelSide> = res
    ? { A: res.A, B: res.B }
    : { A: sideOf(progressOf(live, 'A')), B: sideOf(progressOf(live, 'B')) };
  const leadA = scoreLead(live, 'A');

  const pill = (seat: Seat): string | null => {
    if (res) return res.winner === seat ? 'WINNER' : res.tie ? 'TIE' : null;
    if (!running || before) return null;
    const lead = seat === 'A' ? leadA : -leadA;
    return lead > 0 ? `+${lead} AHEAD` : null;
  };
  const highlight = (seat: Seat): boolean => {
    if (res) return res.winner === seat;
    if (!running) return false;
    return (seat === 'A' ? leadA : -leadA) > 0;
  };

  const eyebrow =
    live.phase === 'ready' ? `READY · ${duelLabel(live)}` : res ? `FINISHED · ${duelLabel(live)}` : `LIVE · ${duelLabel(live)}`;
  const big = live.phase === 'ready' ? clockText(live.duration * 1000) : before ? String(Math.ceil((live.startAt - now) / 1000)) : res ? '0:00' : clockText(live.endAt - now);
  const bothOnline = !!stations.A?.online && !!stations.B?.online;

  return (
    <div className="lv">
      <div className="lv-main">
        <div className="lv-head">
          <div>
            <div className={cx('lv-head__eyebrow', running && 'lv-head__eyebrow--live')}>
              {running && <span className="anim-dot">●</span>} {eyebrow}
            </div>
            <h1 className="lv-head__title">
              {live.names.A} vs {live.names.B}
            </h1>
          </div>
          <div className="lv-head__clock">
            <div className={cx('lv-head__time', before && 'lv-tone-cyan')}>{big}</div>
            <div className="lv-head__sub">
              {before ? 'STARTS IN' : `${DIFFICULTY_LABEL[live.difficulty].toUpperCase()} · ${live.duration}S`}
            </div>
          </div>
        </div>

        <div className="lv-cards">
          <SeatCard live={live} seat="A" side={sides.A} station={stations.A} pill={pill('A')} highlight={highlight('A')} />
          <SeatCard live={live} seat="B" side={sides.B} station={stations.B} pill={pill('B')} highlight={highlight('B')} />
        </div>

        <div className="lv-ctrl">
          {live.phase === 'ready' && (
            <>
              <div className="lv-ctrl__text">
                Both laptops show the match screen now.
                <br />
                <span className="lv-ctrl__dim">
                  {bothOnline ? 'Start when both players have their hands on the keyboard.' : 'Waiting: one laptop is offline.'}
                </span>
              </div>
              <div className="lv-ctrl__btns">
                <Button tone="neutral" variant="outline" size="md" disabled={busy} onClick={() => act(() => endLiveDuel(live))}>
                  Cancel
                </Button>
                <Button tone="cyan" size="md" leadingIcon="play" disabled={busy} onClick={() => act(() => startDuel(live))}>
                  Start duel
                </Button>
              </div>
            </>
          )}
          {running && (
            <>
              <div className="lv-ctrl__text">
                When time is up, the higher score wins automatically
                <br />
                <span className="lv-ctrl__dim">
                  {live.mode === 'test' ? 'Test duel: nothing goes into the bracket.' : 'and moves into the bracket. Tie → you get a rematch button.'}
                </span>
              </div>
              <div className="lv-ctrl__btns">
                <Button tone="neutral" variant="outline" size="md" disabled={busy} onClick={() => act(() => startDuel(live))}>
                  Restart duel
                </Button>
                <Button tone="alert" variant="outline" size="md" leadingIcon="stop" disabled={busy} onClick={() => act(() => endLiveDuel(live))}>
                  Stop
                </Button>
              </div>
            </>
          )}
          {res && (
            <>
              <div className="lv-ctrl__text">
                {res.tie
                  ? `It's a tie, ${res.A.score}–${res.B.score}. Start a rematch.`
                  : `${live.names[res.winner ?? 'A']} wins ${Math.max(res.A.score, res.B.score)}–${Math.min(res.A.score, res.B.score)}.`}
                <br />
                <span className="lv-ctrl__dim">
                  {live.mode === 'test'
                    ? 'Test duel done: both laptops work.'
                    : res.tie
                      ? 'Same text length, new text. The bracket waits for the rematch.'
                      : live.champion
                        ? `${live.champion.name} wins the cup! Both laptops show the champion.`
                        : 'The result is in the bracket. Start the next duel on the right.'}
                </span>
              </div>
              <div className="lv-ctrl__btns">
                <Button tone="neutral" variant="outline" size="md" disabled={busy} onClick={() => act(() => endLiveDuel(live))}>
                  Done
                </Button>
                {(res.tie || live.mode === 'test') && (
                  <Button tone="cyan" size="md" leadingIcon="refresh" disabled={busy} onClick={() => act(() => startDuel(live))}>
                    {res.tie ? 'Rematch' : 'Run again'}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <Aside live={live} />
    </div>
  );
}
