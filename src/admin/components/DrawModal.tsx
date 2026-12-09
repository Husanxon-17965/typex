import { useEffect, useRef, useState } from 'react';
import {
  applyDraw,
  matchShort,
  proposeDraw,
  roundMatches,
  roundName,
  roundTitle,
  winnersOf,
  type Cup,
  type DrawPairs,
} from '../../cup/bracket';
import type { Live } from '../../cup/live';
import { changeCup, loadCupMatch } from '../../realtime/cups';
import { Button, Ring } from '../../ui';
import './DrawModal.css';
import { reportError } from './ErrorToast';

interface DrawModalProps {
  cup: Cup;
  round: number;
  live: Live | null;
  onClose: () => void;
  /** confirmed and the first duel is on the laptops */
  onLoaded: () => void;
}

/** Screen 21 – random draw for the next round: shuffle, then confirm. */
export function DrawModal({ cup, round, live, onClose, onLoaded }: DrawModalProps) {
  const [pairs, setPairs] = useState<DrawPairs>(() => proposeDraw(cup, round, Math.random));
  const [shuffles, setShuffles] = useState(1);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const laptopsFree = !live || live.phase === 'idle' || live.phase === 'results';
  const prevTitle = roundTitle(cup.size, round - 1).toUpperCase();
  const short = (i: number) => matchShort(cup.size, { round, slot: i });
  const label = roundName(cup.size, round);

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !dialogRef.current) return;
      // keep Tab inside the dialog
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function confirm() {
    setBusy(true);
    const next = applyDraw(cup, round, pairs);
    const text = `${label} draw: ${pairs.map(([a, b]) => (b ? `${a} vs ${b}` : `${a} free pass`)).join(' · ')}`;
    try {
      await changeCup(cup, next, text);
      const first = roundMatches(next, round).find((m) => m.status === 'queued');
      if (laptopsFree && first) {
        await loadCupMatch(next, first, live);
        onLoaded();
      } else {
        onClose();
      }
    } catch (err) {
      reportError(err);
      setBusy(false);
    }
  }

  return (
    <div className="draw-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialogRef} className="draw" role="dialog" aria-modal="true" aria-label={`${label} random draw`} tabIndex={-1}>
        <Ring size={300} inner={64} className="draw__ring" />
        <div className="draw__head">
          <div className="draw__eyebrow">ALL {prevTitle} DONE</div>
          <h2 className="draw__title">{label} draw</h2>
        </div>
        <div className="draw__chips">
          {winnersOf(cup, round - 1).map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
        <div className="draw__pairs">
          {pairs.map(([a, b], i) => (
            <div key={`${a}-${b ?? 'bye'}`} className="draw__pair">
              <span className="draw__label">{short(i).toUpperCase().replace('SF', 'SEMI').replace('QF', 'QUARTER')}</span>
              <span className="draw__a">{a}</span>
              <span className="draw__vs">{b ? 'VS' : ''}</span>
              <span className={b ? 'draw__b' : 'draw__bye'}>{b ?? 'free pass'}</span>
            </div>
          ))}
        </div>
        <div className="draw__actions">
          <Button
            tone="cyan"
            variant="outline"
            size="lg"
            leadingIcon="refresh"
            disabled={busy}
            onClick={() => {
              setPairs(proposeDraw(cup, round, Math.random));
              setShuffles((n) => n + 1);
            }}
          >
            Shuffle again
          </Button>
          <Button tone="cyan" size="lg" icon="arrowRight" disabled={busy} onClick={() => void confirm()}>
            {laptopsFree ? `Confirm draw · load ${short(0)}` : 'Confirm draw'}
          </Button>
        </div>
        <div className="draw__note">
          Draw #{shuffles} · players see their new opponent as soon as you confirm · Esc to cancel
        </div>
      </div>
    </div>
  );
}
