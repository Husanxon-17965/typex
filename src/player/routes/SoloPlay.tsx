import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateText } from '../../content/generator';
import { randomSeed } from '../../content/rng';
import { ghostPosition } from '../../engine/ghost';
import { typedChar } from '../../engine/keys';
import { TypingSession, type LiveStats } from '../../engine/typing';
import { loadBest, loadSoloSettings, settingsKey, type SoloSettings } from '../../lib/soloStore';
import { Chip, Kbd, Logo, Stage, cx } from '../../ui';
import { RaceText, type OtherCaret, type RaceTextHandle } from '../components/RaceText';
import { DIFFICULTY_LABEL } from '../solo/labels';
import { finishSoloRun, saveLastResult } from '../solo/soloResult';
import './SoloPlay.css';

const ERROR_FLASH_MS = 350;
const HUD_EVERY_MS = 250;

function newSession(s: SoloSettings): TypingSession {
  const text = generateText({ lang: s.lang, difficulty: s.difficulty, durationSec: s.duration, seed: randomSeed() });
  return new TypingSession(text, s.duration * 1000);
}

function lettersAhead(delta: number): string {
  if (delta === 0) return 'level with you';
  const n = Math.abs(delta);
  return `${n} letter${n === 1 ? '' : 's'} ${delta > 0 ? 'ahead' : 'behind'}`;
}

/** Screen 03 – solo typing. */
export function SoloPlay() {
  const navigate = useNavigate();
  const settings = useMemo(loadSoloSettings, []);
  const best = useMemo(() => (settings.ghost ? loadBest(settingsKey(settings)) : null), [settings]);

  const [session, setSession] = useState(() => newSession(settings));
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [errorAt, setErrorAt] = useState<number | null>(null);
  const [windowFocused, setWindowFocused] = useState(true);
  const [hud, setHud] = useState<LiveStats>(() => session.live(0));
  const hudAt = useRef(0);
  const finished = useRef(false);
  const textRef = useRef<RaceTextHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const now = performance.now();

  const refreshHud = useCallback(
    (t: number, force = false) => {
      if (force || t - hudAt.current >= HUD_EVERY_MS) {
        hudAt.current = t;
        setHud(session.live(t));
      }
    },
    [session],
  );

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    const result = finishSoloRun(session, performance.now(), settings, new Date());
    saveLastResult(result);
    navigate('/solo/result');
  }, [session, settings, navigate]);

  const restart = useCallback(() => {
    finished.current = false;
    const next = newSession(settings);
    setSession(next);
    setErrorAt(null);
    setHud(next.live(0));
    inputRef.current?.focus();
  }, [settings]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        restart();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        navigate('/solo');
        return;
      }
      const ch = typedChar({
        key: e.key,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        isComposing: e.isComposing,
        altGraph: e.getModifierState?.('AltGraph') ?? false,
      });
      if (ch === null || finished.current) return;
      e.preventDefault();
      const t = performance.now();
      const r = session.press(ch, t);
      if (r === 'wrong') {
        setErrorAt(t);
        textRef.current?.shake();
      } else if (r !== 'ignored') {
        setErrorAt(null);
      }
      if (r === 'finished') {
        finish();
        return;
      }
      refreshHud(t, !session.started || session.strokes.length === 1);
      rerender();
    };
    const block = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', block);
      window.removeEventListener('drop', block);
    };
  }, [session, restart, finish, navigate, refreshHud]);

  // clock: 10 ticks/s while running (timer bar, ghost caret), HUD every 250 ms
  const started = session.started;
  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => {
      const t = performance.now();
      if (session.isOver(t)) {
        window.clearInterval(id);
        finish();
        return;
      }
      refreshHud(t);
      rerender();
    }, 100);
    return () => window.clearInterval(id);
  }, [started, session, finish, refreshHud]);

  // wrong-key flash ends after 350 ms
  useEffect(() => {
    if (errorAt === null) return;
    const id = window.setTimeout(() => setErrorAt(null), ERROR_FLASH_MS);
    return () => window.clearTimeout(id);
  }, [errorAt]);

  // "click to focus" when the window loses focus
  useEffect(() => {
    const onBlur = () => setWindowFocused(false);
    const onFocus = () => setWindowFocused(true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    inputRef.current?.focus();
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const elapsed = session.elapsed(now);
  const timeLeft = started ? hud.timeLeftMs : session.durationMs;
  const secondsLeft = Math.ceil(Math.max(0, session.durationMs - elapsed) / 1000);
  const ghostPos = best ? ghostPosition(best.ghost, elapsed) : null;
  const others: OtherCaret[] = ghostPos === null ? [] : [{ id: 'ghost', pos: ghostPos, tone: 'purple', faint: true }];
  const focusMode = settings.focus && started;

  return (
    <Stage
      className={cx('solo-play', focusMode && 'solo-play--focus')}
      label="Solo typing"
      backdrop={
        <div className="solo-play__timer" aria-hidden="true">
          <div style={{ width: `${(elapsed / session.durationMs) * 100}%` }} />
        </div>
      }
    >
      <input
        ref={inputRef}
        className="solo-play__input"
        aria-label="Typing input"
        value=""
        onChange={() => undefined}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />

      <div className="solo-play__hud">
        <div className="solo-play__numbers">
          <div className="solo-play__time" aria-label={`${secondsLeft} seconds left`}>
            {started ? secondsLeft : Math.round(timeLeft / 1000)}
          </div>
          <div className="solo-play__live">
            <div>
              <div className="solo-play__val">{started ? Math.round(hud.wpm) : 0}</div>
              <div className="solo-play__lbl">WPM</div>
            </div>
            <div>
              <div className="solo-play__val">{started ? `${Math.round(hud.acc)}%` : '100%'}</div>
              <div className="solo-play__lbl">ACCURACY</div>
            </div>
          </div>
        </div>
        <div className="solo-play__chips fades">
          <Chip>{DIFFICULTY_LABEL[settings.difficulty].toUpperCase()}</Chip>
          <Chip>{settings.duration} S</Chip>
          {best && <Chip tone="purple">GHOST · {Math.round(best.wpm)} WPM</Chip>}
        </div>
      </div>

      {!started && (
        <div className="solo-play__hint" role="status">
          Start typing. The clock starts with your first key.
        </div>
      )}

      <div className="solo-play__text" onMouseDown={() => inputRef.current?.focus()} onContextMenu={(e) => e.preventDefault()}>
        <RaceText
          ref={textRef}
          text={session.text}
          pos={session.pos}
          error={errorAt !== null}
          idle={!started}
          others={others}
        />
        {!windowFocused && (
          <button
            type="button"
            className="solo-play__focus"
            onClick={() => {
              inputRef.current?.focus();
              setWindowFocused(true);
            }}
          >
            Click here to focus
          </button>
        )}
      </div>

      <div className="solo-play__legend fades">
        <span>
          <span className="legend-bar legend-bar--cyan" />
          you
        </span>
        {ghostPos !== null && (
          <span>
            <span className="legend-bar legend-bar--purple" />
            your best run (ghost) · {lettersAhead(ghostPos - session.pos)}
          </span>
        )}
        <span>
          <span className="legend-x">x</span>
          wrong key: fix it to move on
        </span>
      </div>

      <div className="solo-play__keys fades">
        <span>
          <Kbd>Tab</Kbd> restart
        </span>
        <span>
          <Kbd>Esc</Kbd> back to setup
        </span>
      </div>
      <Logo size={48} decorative className="solo-play__logo fades" />
    </Stage>
  );
}
