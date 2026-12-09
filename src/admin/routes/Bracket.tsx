import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addDuel,
  canDraw,
  closeRound1,
  drawLockReason,
  editDuel,
  liveMatch,
  matchLabel,
  matchShort,
  nextFreeSlot,
  removeDuel,
  roundCount,
  roundMatches,
  roundProgress,
  roundTitle,
  type AddError,
  type Cup,
  type Match,
} from '../../cup/bracket';
import { progressOf, sideOf, type Live } from '../../cup/live';
import { useServerNow } from '../../firebase/hooks';
import { useActiveCup, useLive } from '../../realtime/hooks';
import { changeCup, loadCupMatch } from '../../realtime/cups';
import { DIFFICULTY_LABEL } from '../../player/solo/labels';
import { Button, ButtonLink, Icon, PrefixInput, cx } from '../../ui';
import { DrawModal } from '../components/DrawModal';
import { reportError } from '../components/ErrorToast';
import './Bracket.css';

const ADD_ERROR: Record<AddError, string> = {
  names: 'Type both names.',
  same: 'The two names are the same.',
  taken: 'That name is already in the cup. Add a surname or initial.',
  full: 'Round 1 is full.',
};

function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const liveBusy = (live: Live | null) => !!live && (live.phase === 'ready' || live.phase === 'countdown' || live.phase === 'running');

function AddDuel({ cup }: { cup: Cup }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const slot = nextFreeSlot(cup);
  const filled = roundMatches(cup, 1).filter((m) => m.status !== 'empty').length;

  useEffect(() => {
    if (!confirmClose) return;
    const t = window.setTimeout(() => setConfirmClose(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmClose]);

  const submit = () => {
    const r = addDuel(cup, a, b);
    if ('error' in r) {
      setError(ADD_ERROR[r.error]);
      return;
    }
    setError(null);
    setA('');
    setB('');
    void changeCup(cup, r.cup, `${r.match.a} + ${r.match.b} → ${matchShort(cup.size, r.match)}`).catch(reportError);
  };

  return (
    <section className="br-add" aria-label="Add a duel">
      <h2 className="br-add__title">Add a duel</h2>
      <div className="br-add__text">Two people arrived? Type their names. They take the next free slot.</div>
      <form
        className="br-add__form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <PrefixInput prefix="A" tone="cyan" label="Player on laptop A" placeholder="Player on laptop A" value={a} maxLength={24} onChange={(e) => setA(e.target.value)} disabled={!slot} />
        <PrefixInput prefix="B" tone="purple" label="Player on laptop B" placeholder="Player on laptop B" value={b} maxLength={24} onChange={(e) => setB(e.target.value)} disabled={!slot} />
        <div className="br-add__info">
          <span>Goes to</span>
          <b>{slot ? matchLabel(cup.size, slot) : cup.round1Closed ? 'Round 1 is closed' : 'Round 1 is full'}</b>
        </div>
        <div className="br-add__info">
          <span>Text · time</span>
          <span>
            {DIFFICULTY_LABEL[cup.difficulty]} · {cup.duration}s · {cup.lang.toUpperCase()}
          </span>
        </div>
        {error && (
          <div className="br-add__error" role="alert">
            {error}
          </div>
        )}
        <Button type="submit" tone="cyan" size="lg" block disabled={!slot}>
          Add to bracket
        </Button>
      </form>
      {slot && filled > 0 && (
        <button
          type="button"
          className={cx('br-add__close', confirmClose && 'br-add__close--confirm')}
          onClick={() => {
            if (!confirmClose) {
              setConfirmClose(true);
              return;
            }
            setConfirmClose(false);
            void changeCup(cup, closeRound1(cup), `Round 1 closed with ${filled} duel${filled === 1 ? '' : 's'}`).catch(reportError);
          }}
        >
          {confirmClose ? `Sure? Close round 1 with ${filled} duel${filled === 1 ? '' : 's'}` : 'Not enough players? Close round 1'}
        </button>
      )}
      <div className="br-add__foot">Starting is always manual, from the match card or the Live page.</div>
    </section>
  );
}

interface CardProps {
  cup: Cup;
  m: Match;
  live: Live | null;
  now: number;
  onStart: (m: Match) => void;
}

function QueuedCard({ cup, m, live, onStart }: CardProps) {
  const [editing, setEditing] = useState(false);
  const [a, setA] = useState(m.a ?? '');
  const [b, setB] = useState(m.b ?? '');
  const [error, setError] = useState<string | null>(null);
  const busy = liveBusy(live) || !!liveMatch(cup);
  const editable = m.round === 1 && !cup.round1Closed;

  if (editing) {
    return (
      <form
        className="br-match br-match--queued br-match--edit"
        onSubmit={(e) => {
          e.preventDefault();
          const r = editDuel(cup, m.id, a, b);
          if ('error' in r) {
            setError(ADD_ERROR[r.error]);
            return;
          }
          setEditing(false);
          void changeCup(cup, r).catch(reportError);
        }}
      >
        <input className="br-edit" aria-label="Player A" value={a} maxLength={24} onChange={(e) => setA(e.target.value)} />
        <input className="br-edit" aria-label="Player B" value={b} maxLength={24} onChange={(e) => setB(e.target.value)} />
        {error && <div className="br-add__error">{error}</div>}
        <div className="br-match__btns">
          <button type="submit" className="br-link">
            Save
          </button>
          <button type="button" className="br-link br-link--dim" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }
  return (
    <div className="br-match br-match--queued">
      <span className="br-match__vs">
        {m.a} vs {m.b}
      </span>
      <span className="br-match__sub">{busy ? 'ready · waiting for free laptops' : `ready · ${matchShort(cup.size, m)}`}</span>
      <div className="br-match__btns">
        <button type="button" className="br-link" disabled={busy} onClick={() => onStart(m)}>
          <Icon name="play" size={13} strokeWidth={2.6} /> Start
        </button>
        {editable && (
          <>
            <button type="button" className="br-link br-link--dim" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="br-link br-link--dim" onClick={() => void changeCup(cup, removeDuel(cup, m.id), `${m.a} + ${m.b} removed`).catch(reportError)}>
              Remove
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function MatchCard(props: CardProps) {
  const { cup, m, live, now } = props;
  switch (m.status) {
    case 'done': {
      const row = (side: 'a' | 'b') => {
        const win = m.winner === side;
        return (
          <div className={cx('br-row', win ? 'br-row--win' : 'br-row--lose')}>
            <span>
              {win && <Icon name="check" size={14} strokeWidth={3} />} {side === 'a' ? m.a : m.b}
            </span>
            <span>{side === 'a' ? m.scoreA : m.scoreB}</span>
          </div>
        );
      };
      return (
        <div className="br-match br-match--done">
          {row('a')}
          {row('b')}
        </div>
      );
    }
    case 'live': {
      const here = live && live.matchId === m.id && live.cupId === cup.id ? live : null;
      const running = here && (here.phase === 'countdown' || here.phase === 'running');
      const tie = here?.phase === 'results' && here.results?.tie;
      const score = (seat: 'A' | 'B') =>
        here?.results ? here.results[seat].score : running ? sideOf(progressOf(here, seat)).score : '';
      const status = tie ? 'TIE · rematch' : running ? 'LIVE' : 'ON THE LAPTOPS';
      return (
        <div className="br-match br-match--live">
          <div className="br-live__head">
            <span>
              <span className={running ? 'anim-dot' : undefined}>●</span> {status}
            </span>
            <span>{running && here ? clockText(now < here.startAt ? here.duration * 1000 : here.endAt - now) : ''}</span>
          </div>
          <div className="br-live__row">
            <span>{m.a}</span>
            <span>{score('A')}</span>
          </div>
          <div className="br-live__row br-live__row--last">
            <span>{m.b}</span>
            <span>{score('B')}</span>
          </div>
        </div>
      );
    }
    case 'queued':
      return <QueuedCard {...props} />;
    case 'bye':
      return (
        <div className="br-match br-match--bye">
          <span className="br-match__vs">{m.a}</span>
          <span className="br-match__sub">free pass to the next round</span>
        </div>
      );
    default:
      return (
        <div className="br-match br-match--empty">
          {m.round === 1 ? `Slot ${m.slot + 1} · empty` : cup.pairing === 'draw' ? 'awaiting draw' : 'waiting for winners'}
        </div>
      );
  }
}

/** Screen 19 – add duels as players arrive, start them, draw the next round. */
export function Bracket() {
  const navigate = useNavigate();
  const cup = useActiveCup();
  const live = useLive();
  const now = useServerNow(500);
  const [drawRound, setDrawRound] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (cup === undefined) return <div className="admin-loading">Loading the cup…</div>;
  if (cup === null) {
    return (
      <>
        <div className="admin-head">
          <div className="admin-head__eyebrow">Bracket</div>
          <h1 className="admin-head__title">No cup yet</h1>
        </div>
        <div className="br-empty">
          Create a cup first. Then add duels here as players arrive.
          <ButtonLink to="/cups/new" tone="cyan" size="md" icon="arrowRight">
            Create a cup
          </ButtonLink>
        </div>
      </>
    );
  }

  const rounds = roundCount(cup.size);
  const prog = roundProgress(cup);
  const start = (m: Match) => {
    setError(null);
    loadCupMatch(cup, m, live).then(
      () => navigate('/live'),
      () => setError('Could not start this duel. Is another duel on the laptops?'),
    );
  };

  return (
    <div className="br">
      <div className="br-head">
        <div className="admin-head">
          <div className="admin-head__eyebrow">Bracket</div>
          <h1 className="admin-head__title">{cup.name}</h1>
        </div>
        <div className="br-chips">
          <span className="br-chip">
            {cup.size} players · {DIFFICULTY_LABEL[cup.difficulty]} · {cup.duration}s · {cup.pairing === 'draw' ? 'random draw' : 'fast mode'}
          </span>
          <span className="br-chip br-chip--on">
            {cup.champion ? `Champion: ${cup.champion}` : `${roundTitle(cup.size, prog.round)} · ${prog.played} of ${prog.total} played`}
          </span>
        </div>
      </div>
      {error && (
        <div className="br-error" role="alert">
          {error}
        </div>
      )}
      <div className="br-body">
        <AddDuel cup={cup} />
        <section className="br-cols" style={{ gridTemplateColumns: `repeat(${rounds}, minmax(140px, 1fr)) 130px` }} aria-label="Bracket">
          {Array.from({ length: rounds }, (_, i) => {
            const r = i + 1;
            const ms = roundMatches(cup, r);
            const showDraw = cup.pairing === 'draw' && r >= 2 && !cup.drawn.includes(r) && cup.status === 'open';
            const ok = canDraw(cup, r);
            const half = Math.ceil(ms.length / 2);
            const cards = ms.map((m) => <MatchCard key={m.id} cup={cup} m={m} live={live} now={now} onStart={start} />);
            const drawBtn = showDraw ? (
              <button key="draw" type="button" className={cx('br-draw', ok && 'br-draw--on')} disabled={!ok} onClick={() => setDrawRound(r)}>
                Draw {roundTitle(cup.size, r).toLowerCase()}
                <span>{ok ? 'all done · draw now' : drawLockReason(cup, r)}</span>
              </button>
            ) : null;
            return (
              <div key={r} className="br-col">
                <div className={cx('br-col__title', r === prog.round && !cup.champion && 'br-col__title--now')}>
                  {roundTitle(cup.size, r).toUpperCase()}
                </div>
                <div className="br-col__list">
                  {drawBtn && ms.length === 1 ? [drawBtn] : [...cards.slice(0, half), drawBtn, ...cards.slice(half)]}
                  {ms.length === 0 && <div className="br-match br-match--empty">not needed</div>}
                </div>
              </div>
            );
          })}
          <div className="br-col">
            <div className="br-col__title">CHAMPION</div>
            <div className="br-champ">
              <Icon name="trophy" size={64} strokeWidth={1.5} className={cup.champion ? 'br-champ__cup--won' : 'br-champ__cup'} />
              <span className={cx('br-champ__name', cup.champion && 'br-champ__name--won')}>{cup.champion ?? 'to be decided'}</span>
            </div>
          </div>
        </section>
      </div>
      {drawRound !== null && (
        <DrawModal
          cup={cup}
          round={drawRound}
          live={live}
          onClose={() => setDrawRound(null)}
          onLoaded={() => {
            setDrawRound(null);
            navigate('/live');
          }}
        />
      )}
    </div>
  );
}
