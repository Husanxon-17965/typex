import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CUP_DURATIONS, CUP_SIZES, roundCount, roundTitle, type CupSize, type Pairing } from '../../cup/bracket';
import type { Difficulty, Lang } from '../../content/texts';
import { useActiveCup, useCupConfig, useLive } from '../../realtime/hooks';
import { createActiveCup, releaseLiveMatch } from '../../realtime/cups';
import { clearLive } from '../../realtime/live';
import { Button, Segmented, cx } from '../../ui';
import './NewCup.css';

const SIZE_NOTE: Record<CupSize, string> = { 4: '2 wins to lift · ~6 min', 8: '3 wins to lift · ~15 min', 16: '4 wins to lift · ~30 min' };
const DIFFICULTIES: ReadonlyArray<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: 'Easy' },
  { value: 'average', label: 'Average' },
  { value: 'hard', label: 'Hard' },
];
const LANGS: ReadonlyArray<{ value: Lang; label: string }> = [
  { value: 'en', label: 'EN' },
  { value: 'uz', label: 'UZ' },
];
const DURATIONS = CUP_DURATIONS.map((d) => ({ value: d as number, label: `${d}s` }));

/** Screen 18 – create a cup (it replaces the active one and gets a fresh cup code). */
export function NewCup() {
  const navigate = useNavigate();
  const active = useActiveCup();
  const config = useCupConfig();
  const live = useLive();
  const [name, setName] = useState('DAY X Cup #1');
  const [size, setSize] = useState<CupSize>(8);
  const [difficulty, setDifficulty] = useState<Difficulty>('average');
  const [duration, setDuration] = useState(60);
  const [pairing, setPairing] = useState<Pairing>('draw');
  const [lang, setLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duelBusy = live?.phase === 'countdown' || live?.phase === 'running';
  const replacing = active && active.status === 'open';

  async function create() {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) {
      setError('Give the cup a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (live && live.phase !== 'idle') {
        await releaseLiveMatch(live);
        await clearLive();
      }
      await createActiveCup({ name: clean, size, difficulty, duration, lang, pairing }, config?.code ?? null);
      navigate('/bracket');
    } catch {
      setBusy(false);
      setError('Could not create the cup. Check the connection and try again.');
    }
  }

  return (
    <div className="nc">
      <div className="nc-form">
        <div className="admin-head">
          <div className="admin-head__eyebrow">Cups › New</div>
          <h1 className="admin-head__title nc-title">Create a cup</h1>
        </div>
        {replacing && (
          <div className="nc-warn" role="note">
            <b>{active.name}</b> is still running. A new cup replaces it, and both laptops must connect again with the new
            cup code.
          </div>
        )}
        <label className="nc-label">
          CUP NAME
          <input className="nc-input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="nc-field">
          <div className="nc-label">PLAYERS IN THIS CUP</div>
          <div className="nc-sizes" role="radiogroup" aria-label="Players in this cup">
            {CUP_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={size === s}
                className={cx('nc-size', size === s && 'nc-size--on')}
                onClick={() => setSize(s)}
              >
                <div className="nc-size__n">{s}</div>
                <div className="nc-size__note">{SIZE_NOTE[s]}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="nc-row">
          <div className="nc-field">
            <div className="nc-label">DEFAULT DIFFICULTY</div>
            <Segmented label="Default difficulty" options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} surface="panel" />
          </div>
          <div className="nc-field">
            <div className="nc-label">TIME PER DUEL</div>
            <Segmented label="Time per duel" options={DURATIONS} value={duration} onChange={setDuration} surface="panel" />
          </div>
          <div className="nc-field">
            <div className="nc-label">LANGUAGE</div>
            <Segmented label="Language" options={LANGS} value={lang} onChange={setLang} surface="panel" />
          </div>
        </div>
        <div className="nc-field">
          <div className="nc-label">NEXT-ROUND PAIRING</div>
          <label className={cx('nc-radio', pairing === 'draw' && 'nc-radio--on')}>
            <input type="radio" name="pairing" checked={pairing === 'draw'} onChange={() => setPairing('draw')} />
            <span>
              <b>Random draw</b> when the round is finished <span className="nc-dim">· recommended</span>
            </span>
          </label>
          <label className={cx('nc-radio', pairing === 'fast' && 'nc-radio--on')}>
            <input type="radio" name="pairing" checked={pairing === 'fast'} onChange={() => setPairing('fast')} />
            <span>
              <b>Fast mode:</b> pair two winners as soon as both are free
            </span>
          </label>
        </div>
        {error && (
          <div className="nc-error" role="alert">
            {error}
          </div>
        )}
        <Button tone="cyan" size="lg" icon="arrowRight" className="nc-go" disabled={busy || duelBusy || active === undefined} onClick={() => void create()}>
          {duelBusy ? 'Wait until the duel ends' : busy ? 'Creating…' : 'Create cup and open bracket'}
        </Button>
      </div>

      <aside className="nc-preview">
        <div className="nc-label">PREVIEW</div>
        <div className="nc-preview__title">
          {size} players · {size - 1} duels
        </div>
        <div className="nc-preview__list">
          <div className="nc-preview__round">{roundTitle(size, 1).toUpperCase()}</div>
          {Array.from({ length: size / 2 }, (_, i) => (
            <div key={i} className="nc-preview__slot">
              Slot {i + 1} · empty
            </div>
          ))}
        </div>
        <div className="nc-preview__tip">
          No need to collect {size} names first. Add 2 players whenever they arrive, and they fill the next free slot.
          {roundCount(size) > 1 && ' Fewer players? Close round 1 early.'}
        </div>
      </aside>
    </div>
  );
}
