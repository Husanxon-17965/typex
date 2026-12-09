import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CLOCK_OK_MS, clockOk, type Seat, type Station } from '../../cup/live';
import { useCupConfig, useLive, useStations } from '../../realtime/hooks';
import { releaseLiveMatch } from '../../realtime/cups';
import { loadDuel, testDuelSetup } from '../../realtime/live';
import { identifyStation, newCupCode, removeStation } from '../../realtime/stations';
import { Button, Icon, cx } from '../../ui';
import './Stations.css';
import { reportError } from '../components/ErrorToast';

function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function StationCard({ seat, station }: { seat: Seat; station: Station | undefined }) {
  const online = !!station?.online;
  const err = station?.clockError ?? null;
  return (
    <div className={cx('st-card', `st-card--${seat}`, online && 'st-card--online')}>
      <div className="st-card__head">
        <span className="st-card__letter">{seat}</span>
        <span className={cx('st-pill', online ? 'st-pill--on' : station ? 'st-pill--off' : 'st-pill--free')}>
          ● {online ? 'ONLINE' : station ? 'OFFLINE' : 'FREE'}
        </span>
      </div>
      {station ? (
        <div className="st-card__info">
          {station.deviceLabel}
          <br />
          joined {hhmm(station.joinedAt)}
          {station.ping !== null && ` · ping ${station.ping} ms`}
          <br />
          {err === null ? (
            'syncing clock…'
          ) : err <= CLOCK_OK_MS ? (
            `clock in sync (±${err} ms)`
          ) : (
            <span className="st-card__warn">clock unsure (±{err} ms), slow network</span>
          )}
        </div>
      ) : (
        <div className="st-card__info st-card__info--empty">
          No laptop yet. On the laptop: Home → Cup duel → type the code → seat {seat}.
        </div>
      )}
      <div className="st-card__actions">
        <Button
          tone={seat === 'A' ? 'cyan' : 'purple'}
          variant="outline"
          size="sm"
          disabled={!online}
          onClick={() => void identifyStation(seat).catch(reportError)}
        >
          Identify
        </Button>
        <Button tone="neutral" variant="outline" size="sm" disabled={!station} onClick={() => void removeStation(seat).catch(reportError)}>
          Remove
        </Button>
      </div>
    </div>
  );
}

/** Screen 17 – cup code, both stations, checklist, test duel. */
export function Stations() {
  const navigate = useNavigate();
  const config = useCupConfig();
  const stations = useStations();
  const live = useLive();
  const [copied, setCopied] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!confirmNew) return;
    const t = window.setTimeout(() => setConfirmNew(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmNew]);

  const code = config?.code ?? null;
  const makeCode = async () => {
    setBusy(true);
    setConfirmNew(false);
    try {
      await newCupCode(config?.cupId ?? '', code);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(false);
    }
  };

  const checks = [
    { label: 'Laptop A connected', ok: !!stations.A?.online },
    { label: 'Laptop B connected', ok: !!stations.B?.online },
    { label: 'Clocks in sync', ok: clockOk(stations.A) && clockOk(stations.B) },
    { label: 'One test duel played', ok: config?.testDuelAt != null },
  ];
  const done = checks.filter((c) => c.ok).length;
  const duelBusy = live?.phase === 'countdown' || live?.phase === 'running';

  return (
    <>
      <div className="admin-head">
        <div className="admin-head__eyebrow">Stations</div>
        <h1 className="admin-head__title">Which laptops are playing?</h1>
      </div>

      <div className="st-top">
        <section className="st-code" aria-label="Cup code">
          <div className="st-code__label">CUP CODE</div>
          <div className="st-code__code">{config === undefined ? '…' : (code ?? '— — —')}</div>
          <div className="st-code__text">
            {code ? (
              <>
                On each laptop: <b>Home → Cup duel → Connect as cup station</b>, type this code, pick seat A or B.
              </>
            ) : (
              'No cup code yet. Make one, then connect both laptops with it. Creating a cup also makes a new code.'
            )}
          </div>
          <div className="st-code__actions">
            {code ? (
              <>
                <Button
                  tone="purple"
                  size="md"
                  onClick={() => {
                    void navigator.clipboard?.writeText(code).then(() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    });
                  }}
                >
                  {copied ? 'Copied' : 'Copy code'}
                </Button>
                <Button
                  tone={confirmNew ? 'alert' : 'neutral'}
                  variant="outline"
                  size="md"
                  disabled={busy}
                  onClick={() => (confirmNew ? void makeCode() : setConfirmNew(true))}
                >
                  {confirmNew ? 'Sure? Click again' : 'New code'}
                </Button>
              </>
            ) : (
              <Button tone="purple" size="md" disabled={busy || config === undefined} onClick={() => void makeCode()}>
                Make a code
              </Button>
            )}
          </div>
          <div className="st-code__note">A new code disconnects all laptops.</div>
        </section>
        <section className="st-cards" aria-label="Stations">
          <StationCard seat="A" station={stations.A} />
          <StationCard seat="B" station={stations.B} />
        </section>
      </div>

      <div className="st-bottom">
        <section className="st-panel">
          <div className="st-panel__head">
            <h2 className="st-panel__title">Before the event: checklist</h2>
            <span className="st-panel__count">
              {done} of {checks.length} done
            </span>
          </div>
          <div className="st-checks">
            {checks.map((c) => (
              <div key={c.label} className={cx('st-check', c.ok && 'st-check--ok')}>
                {c.ok ? <Icon name="check" size={16} strokeWidth={3} /> : <span className="st-check__circle" aria-hidden="true" />}
                {c.label}
              </div>
            ))}
          </div>
        </section>
        <section className="st-panel">
          <h2 className="st-panel__title">Test duel</h2>
          <div className="st-panel__text">A 15-second race on both laptops. It never goes into the bracket.</div>
          <Button
            tone="cyan"
            size="lg"
            block
            leadingIcon="play"
            disabled={duelBusy}
            onClick={() => {
              void releaseLiveMatch(live)
                .then(() => loadDuel(testDuelSetup()))
                .then(() => navigate('/live'))
                .catch(reportError);
            }}
          >
            {duelBusy ? 'A duel is running' : 'Run test duel'}
          </Button>
        </section>
      </div>
      <div className="st-foot">Laptops that close their browser show as offline here within a few seconds.</div>
    </>
  );
}
