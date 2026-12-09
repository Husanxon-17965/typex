import { useState } from 'react';
import {
  BackLink,
  BarProgress,
  Button,
  Chip,
  DecorBars,
  Dot,
  Icon,
  Kbd,
  Logo,
  Panel,
  PrefixInput,
  Ring,
  Segmented,
  type IconName,
} from '../../ui';
import './Kit.css';

const COLOURS: Array<[string, string, string]> = [
  ['Night', '--night', 'background'],
  ['Panel', '--panel', 'cards'],
  ['Panel 2', '--panel-2', 'inputs'],
  ['Line', '--line', 'borders'],
  ['Line 2', '--line-2', 'dashed / empty'],
  ['DAY Cyan', '--cyan', 'player A, main'],
  ['Ice', '--ice', 'highlights'],
  ['X Purple', '--purple', 'player B (fills)'],
  ['Purple text', '--purple-text', 'small text on dark'],
  ['Teal', '--teal', 'online, success'],
  ['Teal text', '--teal-text', 'teal text'],
  ['Alert', '--alert', 'live, errors'],
  ['Alert text', '--alert-text', 'error text'],
  ['Amber', '--amber', 'waiting'],
  ['Text', '--text', 'main text'],
  ['Text 2', '--text-2', 'body'],
  ['Muted', '--muted', 'labels'],
  ['Faint', '--faint', 'hints'],
  ['Upcoming', '--upcoming', 'race text ahead'],
];

const ICONS: IconName[] = ['arrowRight', 'arrowLeft', 'check', 'plus', 'hash', 'refresh', 'clock', 'users', 'trophy', 'play', 'stop', 'star'];

/** Hidden component gallery (#/kit). Mirrors design/screens/22-style-kit.png. */
export function Kit() {
  const [difficulty, setDifficulty] = useState<'easy' | 'average' | 'hard'>('average');
  const [time, setTime] = useState(60);
  const [lang, setLang] = useState<'en' | 'uz'>('en');
  const [progress, setProgress] = useState(0.6);
  const [nameA, setNameA] = useState('Player A name');

  return (
    <div className="kit">
      <header className="kit__head">
        <div className="kit__brand">
          <Logo size={72} />
          <h1 className="display kit__title">TYPE X · DAY X kit</h1>
        </div>
        <BackLink to="/">Home</BackLink>
      </header>

      <section className="kit__block">
        <h2 className="eyebrow">Colours</h2>
        <div className="kit__colours">
          {COLOURS.map(([name, token, use]) => (
            <div key={token} className="kit__swatch">
              <div className="kit__swatch-fill" style={{ background: `var(${token})` }} />
              <div className="kit__swatch-text">
                <b>{name}</b>
                <span className="mono">{token}</span>
                <span>{use}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="kit__row kit__row--type">
        <section className="kit__block">
          <h2 className="eyebrow">Type</h2>
          <Panel className="kit__panel kit__type">
            <div className="kit__type-hero">
              <span className="display kit__youwin">You win!</span>
              <span className="kit__note">
                Archivo 900 · width 66–75%
                <br />
                headlines, names, big numbers
              </span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>Archivo 700 · buttons and labels</div>
            <div style={{ fontSize: 17, color: 'var(--text-2)' }}>Archivo 400 · body text and hints</div>
            <div className="mono" style={{ fontSize: 22 }}>
              typed text <span style={{ color: 'var(--upcoming)' }}>upcoming text</span>
              <span className="anim-caret kit__caret" aria-hidden="true" />
            </div>
          </Panel>
        </section>
        <section className="kit__block">
          <h2 className="eyebrow">Shapes from the logo</h2>
          <Panel className="kit__panel kit__shapes">
            <Ring size={150} spin />
            <DecorBars
              gap={8}
              pieces={[
                { w: 6, h: 100, color: 'var(--cyan)' },
                { w: 6, h: 60, color: 'var(--ice)' },
                { w: 16, h: 16, color: 'var(--purple)' },
                { w: 6, h: 80, color: 'var(--teal)' },
              ]}
            />
            <div className="kit__note" style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text-2)' }}>
              Segmented ring = countdown, draw, champion (spins slowly).
              <br />
              Bars + squares = corner decoration.
              <br />
              Bar fill = race progress.
            </div>
          </Panel>
        </section>
      </div>

      <section className="kit__block">
        <h2 className="eyebrow">Components</h2>
        <div className="kit__components">
          <div className="kit__stack">
            <Button size="lg" align="between" kbd="Enter">
              Primary action
            </Button>
            <Button size="md" variant="outline" align="start">
              Secondary
            </Button>
            <Button size="md" variant="outline" tone="alert" align="start" leadingIcon="stop">
              Stop / danger
            </Button>
            <div className="kit__inline">
              <Button size="md" tone="teal" icon="arrowRight">
                Teal
              </Button>
              <Button size="md" tone="purple" icon="arrowRight">
                Purple
              </Button>
              <Button size="md" disabled leadingIcon="play">
                Disabled
              </Button>
            </div>
            <div className="kit__inline">
              <Button size="sm" variant="outline" tone="teal">
                Outline teal
              </Button>
              <Button size="sm" variant="outline" tone="purple">
                Identify
              </Button>
              <Button size="sm" variant="outline" tone="neutral">
                Remove
              </Button>
            </div>
            <Button size="xl" glow kbd="Enter">
              Start typing
            </Button>
          </div>

          <div className="kit__stack">
            <PrefixInput prefix="A" label="Example player name" value={nameA} onChange={(e) => setNameA(e.target.value)} />
            <PrefixInput prefix="B" tone="purple" label="Example player B" placeholder="Player on laptop B" />
            <Segmented
              label="Difficulty"
              value={difficulty}
              onChange={setDifficulty}
              options={[
                { value: 'easy', label: 'Easy' },
                { value: 'average', label: 'Average' },
                { value: 'hard', label: 'Hard' },
              ]}
            />
            <Segmented
              label="Time"
              size="lg"
              surface="panel-2"
              value={time}
              onChange={setTime}
              options={[15, 30, 60, 120].map((s) => ({ value: s, label: `${s}s` }))}
            />
            <Segmented
              label="Language"
              tone="teal"
              surface="night"
              value={lang}
              onChange={setLang}
              options={[
                { value: 'en', label: 'EN' },
                { value: 'uz', label: 'UZ' },
              ]}
            />
            <BarProgress label="Player A progress" value={progress} />
            <BarProgress label="Player B progress" value={progress * 0.8} tone="purple" height={26} />
            <BarProgress label="Player C progress" value={progress * 0.6} tone="teal" />
            <label className="kit__note">
              progress{' '}
              <input type="range" min={0} max={100} value={Math.round(progress * 100)} onChange={(e) => setProgress(Number(e.target.value) / 100)} />
            </label>
          </div>

          <div className="kit__stack" style={{ fontSize: 14 }}>
            <div className="kit-match">
              <div className="kit-match__row kit-match__row--win">
                <span>
                  <Icon name="check" size={14} strokeWidth={3} /> Winner
                </span>
                <span>81</span>
              </div>
              <div className="kit-match__row">
                <span>Loser</span>
                <span>71</span>
              </div>
            </div>
            <div className="kit-live">
              <span className="anim-live">●</span> LIVE match
            </div>
            <Panel tone="dashed" className="kit-empty">
              Empty slot / awaiting draw
            </Panel>
            <div className="kit__inline">
              <Chip>AVERAGE</Chip>
              <Chip>60 S</Chip>
              <Chip tone="purple">GHOST · 87 WPM</Chip>
              <Chip tone="solid-cyan">LEADING</Chip>
            </div>
            <div className="kit__inline">
              <Chip size="sm">works offline</Chip>
              <Chip size="lg" tone="cyan">
                <Dot tone="cyan" /> Cup station · Laptop A
              </Chip>
            </div>
            <div className="kit__inline" style={{ color: 'var(--text-2)' }}>
              <span className="kit__inline">
                <Dot /> online
              </span>
              <span className="kit__inline">
                <Dot tone="amber" pulse /> waiting
              </span>
              <span className="kit__inline">
                <Dot tone="alert" /> in duel
              </span>
              <span className="kit__inline">
                <Dot tone="off" size={10} /> free
              </span>
            </div>
            <div className="kit__inline" style={{ color: 'var(--faint)' }}>
              <Kbd>Tab</Kbd> restart <Kbd>Esc</Kbd> back
            </div>
            <div className="kit__inline" style={{ color: 'var(--cyan)' }}>
              {ICONS.map((n) => (
                <Icon key={n} name={n} size={24} label={n} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="kit__levels">
        <Panel className="kit__level">
          <b style={{ color: 'var(--teal-text)' }}>Easy</b> · common short words, lowercase, no punctuation
        </Panel>
        <Panel className="kit__level">
          <b style={{ color: 'var(--cyan)' }}>Average</b> · real sentences with capitals, commas, full stops
        </Panel>
        <Panel className="kit__level">
          <b style={{ color: 'var(--purple-text)' }}>Hard</b> · numbers, symbols and real code lines
        </Panel>
      </div>
    </div>
  );
}
