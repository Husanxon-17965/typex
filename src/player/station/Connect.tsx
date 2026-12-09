import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isCupCode, normalizeCupCode, type Seat, type Station } from '../../cup/live';
import { deviceLabel } from '../../lib/device';
import { claimErrorOf, claimSeat, lookupCupCode, saveStation, type CupCodeInfo } from '../../realtime/stations';
import { withTimeout } from '../../lib/timeout';
import { Icon, cx } from '../../ui';
import { StationTop } from './StationTop';

interface ConnectProps {
  uid: string;
  stations: Partial<Record<Seat, Station>>;
  initialCode: string;
  /** shown above the form (e.g. "The admin made a new code") */
  notice: string | null;
  onConnected: (seat: Seat, info: CupCodeInfo) => void;
}

const CLAIM_MESSAGE = {
  'old-code': 'That code is not the current one any more. Ask the admin for the code on the Stations page.',
  taken: 'Someone else just took that seat. Pick the other one, or ask the admin to remove it.',
  network: 'Could not connect. Check the internet and try again.',
} as const;

/** Screen 09 – type the cup code, pick seat A or B. */
export function Connect({ uid, stations, initialCode, notice, onConnected }: ConnectProps) {
  const [code, setCode] = useState(initialCode);
  const [info, setInfo] = useState<CupCodeInfo | null>(null);
  const [lookup, setLookup] = useState<'idle' | 'checking' | 'found' | 'unknown' | 'error'>('idle');
  const [seat, setSeat] = useState<Seat | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInfo(null);
    if (!isCupCode(code)) {
      setLookup('idle');
      return;
    }
    setLookup('checking');
    let alive = true;
    const t = window.setTimeout(() => {
      withTimeout(lookupCupCode(code), 8000).then(
        (found) => {
          if (!alive) return;
          setInfo(found);
          setLookup(found ? 'found' : 'unknown');
        },
        () => alive && setLookup('error'),
      );
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [code]);

  const takenBy = (s: Seat) => {
    const st = stations[s];
    return st && st.uid !== uid ? st : null;
  };
  const chosen = seat && !takenBy(seat) ? seat : null;

  async function connect() {
    if (!info || !chosen) return;
    setBusy(true);
    setError(null);
    try {
      await withTimeout(claimSeat(info.code, chosen, uid, deviceLabel(navigator.userAgent)), 10_000);
      saveStation({ code: info.code, seat: chosen });
      onConnected(chosen, info);
    } catch (err) {
      setError(CLAIM_MESSAGE[claimErrorOf(err)]);
      setBusy(false);
    }
  }

  return (
    <>
      <StationTop />
      <div className="connect">
        <div>
          <div className="station__eyebrow">MODE 03 · EVENT</div>
          <h1 className="display connect__title">Connect this laptop</h1>
        </div>
        {notice && (
          <div className="connect__notice" role="status">
            {notice}
          </div>
        )}
        <label className="connect__label">
          1 · CUP CODE (FROM THE ADMIN SCREEN)
          <input
            className={cx('connect__code', lookup === 'found' && 'connect__code--ok')}
            value={code}
            placeholder="DX-0000"
            aria-label="Cup code"
            autoComplete="off"
            spellCheck={false}
            autoFocus={!initialCode}
            onChange={(e) => {
              setCode(normalizeCupCode(e.target.value));
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void connect();
            }}
          />
        </label>
        <div className={cx('connect__found', (lookup === 'unknown' || lookup === 'error') && 'connect__found--bad')} role="status">
          {lookup === 'checking' && 'Checking…'}
          {lookup === 'found' && info && (
            <>
              <Icon name="check" size={15} strokeWidth={3} /> Found:{' '}
              {info.cupName ? `${info.cupName} · ${info.cupSize} players` : 'no cup yet, test duels only'}
            </>
          )}
          {lookup === 'unknown' && 'No cup with this code. Check the code on the admin Stations page.'}
          {lookup === 'error' && 'Could not check the code. Check the internet.'}
          {lookup === 'idle' && ' '}
        </div>

        <div className="connect__seats-block">
          <div className="connect__label">2 · WHICH SEAT IS THIS LAPTOP?</div>
          <div className="connect__seats" role="radiogroup" aria-label="Seat">
            {(['A', 'B'] as const).map((s) => {
              const other = takenBy(s);
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={chosen === s}
                  disabled={!!other}
                  className={cx('seat-pick', `seat-pick--${s}`, chosen === s && 'seat-pick--on')}
                  onClick={() => setSeat(s)}
                >
                  <span className="seat-pick__letter">{s}</span>
                  <span className="seat-pick__text">
                    <span className="seat-pick__name">Laptop {s}</span>
                    <span className={cx('seat-pick__state', other && 'seat-pick__state--taken')}>
                      {other ? `taken · ${other.online ? 'online' : 'offline'}` : 'free'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="connect__error" role="alert">
            {error}
          </div>
        )}
        <button type="button" className="connect__go" disabled={!info || !chosen || busy} onClick={() => void connect()}>
          {busy ? 'Connecting…' : chosen ? `Connect as Laptop ${chosen}` : 'Pick a seat'}
          {!busy && chosen && <Icon name="arrowRight" size={22} strokeWidth={2.6} />}
        </button>
      </div>

      <aside className="connect-help">
        <h2 className="connect-help__title">Where is the code?</h2>
        <div className="connect-help__step">
          <b>1</b>
          <span>
            The admin opens the admin site and goes to <b>Stations</b>.
          </span>
        </div>
        <div className="connect-help__step">
          <b>2</b>
          <span>The cup code is shown there in big letters.</span>
        </div>
        <div className="connect-help__step">
          <b>3</b>
          <span>Type it here and pick a seat. Do the same on the other laptop with the other seat.</span>
        </div>
        <div className="connect-help__tip">
          No admin yet, or testing before the event? Run a <Link to="/friend">Friend match</Link> between the two laptops. It uses
          the same race engine.
        </div>
      </aside>
    </>
  );
}
