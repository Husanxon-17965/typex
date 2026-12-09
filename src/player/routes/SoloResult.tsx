import { useEffect, useMemo } from 'react';
import { useBackgroundMusic } from '../../lib/music';
import { Navigate, useNavigate } from 'react-router-dom';
import { BackLink, ButtonLink, Chip, Icon, Logo, Stage } from '../../ui';
import { Celebrate } from '../components/Celebrate';
import { KeyHeat } from '../components/KeyHeat';
import { SpeedChart } from '../components/SpeedChart';
import { DIFFICULTY_LABEL, LANG_SHORT } from '../solo/labels';
import { loadLastResult } from '../solo/soloResult';
import './SoloResult.css';

function keyLabel(k: string): string {
  return k.length === 1 && /\p{L}/u.test(k) ? k.toUpperCase() : k;
}

/** Screen 04 – solo result. */
export function SoloResult() {
  useBackgroundMusic();
  const navigate = useNavigate();
  const r = useMemo(loadLastResult, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        navigate('/solo/play');
      } else if (e.key === 'Escape') {
        navigate('/solo');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  if (!r) return <Navigate to="/solo" replace />;

  const { stats, settings } = r;
  const slowest = r.slowest[0];
  const totalSec = stats.finished ? stats.elapsedMs / 1000 : settings.duration;

  const cells: Array<{ label: string; value: string; hint: string }> = [
    { label: 'RAW WPM', value: String(Math.round(stats.raw)), hint: 'speed incl. mistakes' },
    { label: 'CONSISTENCY', value: `${Math.round(stats.consistency)}%`, hint: 'how steady you were' },
    { label: 'CHARACTERS', value: `${stats.correct} / ${stats.wrong}`, hint: 'correct / wrong keys' },
    {
      label: 'SLOWEST KEY',
      value: slowest ? `${keyLabel(slowest.key)} · ${(slowest.avg / 1000).toFixed(2)}s` : '–',
      hint: slowest ? 'avg time to find it' : 'type a bit longer to see it',
    },
    { label: 'TESTS TODAY', value: String(r.testsToday), hint: 'on this laptop' },
  ];

  return (
    <Stage className="solo-result" label="Solo result">
      <header className="solo-result__top">
        <div className="solo-result__brand">
          <BackLink to="/" icon="home">
            Home
          </BackLink>
          <Logo size={44} glow="soft" />
          <span>Solo practice · result</span>
        </div>
        <div className="solo-result__chips">
          <Chip>{DIFFICULTY_LABEL[settings.difficulty].toUpperCase()}</Chip>
          <Chip>{settings.duration} S</Chip>
          <Chip>{LANG_SHORT[settings.lang]}</Chip>
        </div>
      </header>

      <section className="solo-result__main" aria-label="Your result">
        <div className="solo-result__label">WPM</div>
        <div className="solo-result__wpm">{Math.round(stats.wpm)}</div>
        {r.isPb && (
          <div className="solo-result__pb">
            <Icon name="star" size={16} />
            NEW PERSONAL BEST{r.pbDiff ? ` (+${r.pbDiff})` : ''}
          </div>
        )}
        <div className="solo-result__pair">
          <div>
            <div className="solo-result__big">{Math.round(stats.acc)}%</div>
            <div className="solo-result__label">ACCURACY</div>
          </div>
          <div>
            <div className="solo-result__big solo-result__rank">{r.rank}</div>
            <div className="solo-result__label">YOUR RANK</div>
          </div>
        </div>
      </section>

      <section className="solo-result__chart" aria-labelledby="chart-title">
        <div className="solo-result__chart-head">
          <span id="chart-title">Speed over time</span>
          <span className="solo-result__legend">
            <span>
              <i className="swatch swatch--cyan" /> wpm
            </span>
            <span>
              <i className="swatch swatch--purple" /> raw
            </span>
            <span className="solo-result__err">× errors</span>
          </span>
        </div>
        <SpeedChart samples={r.samples} errors={r.errors} totalSec={totalSec} />
      </section>

      <dl className="solo-result__stats">
        {cells.map((c) => (
          <div key={c.label} className="solo-result__cell">
            <dt>{c.label}</dt>
            <dd>
              <span className="solo-result__cell-val">{c.value}</span>
              <span className="solo-result__cell-hint">{c.hint}</span>
            </dd>
          </div>
        ))}
      </dl>

      <section className="solo-result__keys" aria-labelledby="keys-title">
        <div className="solo-result__keys-head">
          <span id="keys-title">Your slowest keys</span>
          <span>darker purple = slower · train these next</span>
        </div>
        <KeyHeat levels={r.heat} />
      </section>

      <div className="solo-result__actions">
        <ButtonLink to="/solo/play" size="xl" align="between" kbd="Tab">
          Try again
        </ButtonLink>
        <ButtonLink to="/solo" variant="outline" size="lg" align="start" className="solo-result__btn">
          Change difficulty or time
        </ButtonLink>
        <ButtonLink to="/" variant="outline" tone="neutral" size="lg" align="start" className="solo-result__btn">
          Back to home
        </ButtonLink>
        <p className="solo-result__note">Saved on this laptop only. Solo results never go on a leaderboard.</p>
      </div>
      {r.isPb && <Celebrate id={`pb-${r.settings.difficulty}-${r.settings.duration}-${r.settings.lang}-${r.stats.keys}-${r.stats.elapsedMs}`} />}
    </Stage>
  );
}
