import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useBackgroundMusic } from '../../lib/music';
import { useNavigate } from 'react-router-dom';
import { DIFFICULTIES, type Difficulty, type Lang } from '../../content/texts';
import { loadSoloSettings, saveSoloSettings, SOLO_DURATIONS, type SoloSettings } from '../../lib/soloStore';
import { BackLink, Button, DecorBars, Logo, Segmented, Stage, cx } from '../../ui';
import { DIFFICULTY_LABEL, LANG_LABEL } from '../solo/labels';
import './SoloSetup.css';

interface DifficultyInfo {
  tag: string;
  tone: 'teal' | 'cyan' | 'purple';
  text: string;
  sample: Record<Lang, string>;
}

const INFO: Record<Difficulty, DifficultyInfo> = {
  easy: {
    tag: 'warm-up',
    tone: 'teal',
    text: 'Short common words, all lowercase.',
    sample: { en: 'we type fast and the code is fun', uz: "biz tez yozamiz va kod qiziq" },
  },
  average: {
    tag: 'most popular',
    tone: 'cyan',
    text: 'Real sentences with capitals and commas.',
    sample: { en: 'Every app starts with one line.', uz: 'Har bir dastur bitta qatordan boshlanadi.' },
  },
  hard: {
    tag: 'for devs',
    tone: 'purple',
    text: 'Punctuation, numbers and real code.',
    sample: { en: 'const score = wpm * (acc / 100);', uz: 'const score = wpm * (acc / 100);' },
  },
};

/** Screen 02 – solo setup. Selections are remembered; Enter starts. */
export function SoloSetup() {
  useBackgroundMusic();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SoloSettings>(loadSoloSettings);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const update = useCallback((patch: Partial<SoloSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSoloSettings(next);
      return next;
    });
  }, []);

  const start = useCallback(() => navigate('/solo/play'), [navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.isComposing) {
        if (e.target instanceof Element && e.target.closest('a')) return; // Enter on a link follows it
        e.preventDefault();
        start();
      } else if (e.key === 'Escape') {
        navigate('/');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [start, navigate]);

  const onCardKey = (e: ReactKeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + DIFFICULTIES.length) % DIFFICULTIES.length;
    const d = DIFFICULTIES[next];
    if (d) update({ difficulty: d });
    cardRefs.current[next]?.focus();
  };

  return (
    <Stage
      className="solo-setup"
      label="Solo practice setup"
      backdrop={
        <DecorBars
          className="solo-setup__decor"
          align="flex-start"
          pieces={[
            { w: 16, h: 16, color: 'var(--purple)' },
            { w: 6, h: 90, color: 'var(--cyan)' },
            { w: 6, h: 54, color: 'var(--ice)' },
          ]}
        />
      }
    >
      <header className="screen-top">
        <BackLink to="/">Home</BackLink>
        <Logo size={44} glow="soft" />
      </header>

      <div className="solo-setup__title">
        <div className="solo-setup__eyebrow">MODE 01 · NO RANKING</div>
        <h1>Solo practice</h1>
      </div>

      <section className="solo-setup__difficulty" aria-labelledby="solo-diff">
        <h2 id="solo-diff" className="eyebrow">
          1 · Difficulty
        </h2>
        <div className="solo-setup__cards" role="radiogroup" aria-labelledby="solo-diff">
          {DIFFICULTIES.map((d, i) => {
            const info = INFO[d];
            const on = settings.difficulty === d;
            return (
              <button
                key={d}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                className={cx('diff-card', on && 'diff-card--on')}
                onClick={() => update({ difficulty: d })}
                onKeyDown={(e) => onCardKey(e, i)}
              >
                <span className="diff-card__head">
                  <span className="diff-card__name">{DIFFICULTY_LABEL[d]}</span>
                  <span className={`diff-card__tag diff-card__tag--${info.tone}`}>{info.tag}</span>
                </span>
                <span className="diff-card__text">{info.text}</span>
                <span className="diff-card__sample">{info.sample[settings.lang]}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="solo-setup__row">
        <section className="solo-setup__group">
          <h2 className="eyebrow">2 · Time</h2>
          <Segmented
            label="Time"
            size="lg"
            surface="panel-2"
            value={settings.duration}
            onChange={(duration) => update({ duration })}
            options={SOLO_DURATIONS.map((s) => ({ value: s, label: `${s}s` }))}
          />
        </section>
        <section className="solo-setup__group">
          <h2 className="eyebrow">3 · Language</h2>
          <Segmented
            label="Language"
            size="lg"
            surface="panel-2"
            className="solo-setup__lang"
            value={settings.lang}
            onChange={(lang) => update({ lang })}
            options={[
              { value: 'en', label: 'EN' },
              { value: 'uz', label: 'UZ' },
            ]}
          />
        </section>
        <section className="solo-setup__group">
          <h2 className="eyebrow">Extras</h2>
          <label className="solo-setup__check">
            Race my best (ghost caret)
            <input type="checkbox" checked={settings.ghost} onChange={(e) => update({ ghost: e.target.checked })} />
          </label>
          <label className="solo-setup__check">
            Focus mode while typing
            <input type="checkbox" checked={settings.focus} onChange={(e) => update({ focus: e.target.checked })} />
          </label>
        </section>
      </div>

      <div className="solo-setup__bottom">
        <div className="solo-setup__ready">
          Ready:{' '}
          <b>
            {DIFFICULTY_LABEL[settings.difficulty]} · {settings.duration} seconds · {LANG_LABEL[settings.lang]}
          </b>
        </div>
        <Button size="xl" glow kbd="Enter" className="solo-setup__start" onClick={start}>
          Start typing
        </Button>
      </div>
    </Stage>
  );
}
