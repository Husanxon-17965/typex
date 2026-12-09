import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import './RaceText.css';

export type CaretTone = 'cyan' | 'purple' | 'teal' | 'ice';

export interface OtherCaret {
  id: string;
  pos: number;
  tone: CaretTone;
  /** Name tag above the caret (friend/cup races). Omit for the ghost. */
  label?: string;
  /** Ghost caret is drawn a bit transparent. */
  faint?: boolean;
}

interface RaceTextProps {
  text: string;
  /** your cursor (characters typed so far, right or wrong) */
  pos: number;
  /** positions before the cursor that were typed wrong (shown red), ascending */
  wrong?: ReadonlyArray<number>;
  /** current character flashes red (a letter typed where a space belongs) */
  error?: boolean;
  /** caret blinks while waiting for the first key */
  idle?: boolean;
  others?: ReadonlyArray<OtherCaret>;
  /** visible lines (design: 4 × 64px) */
  lines?: number;
  /** false for spectators: no own caret, nothing typed */
  showMe?: boolean;
}

export interface RaceTextHandle {
  /** 5px shake on a wrong key (skipped with reduced motion). */
  shake: () => void;
}

const LINE = 64;

interface Mark {
  me: boolean;
  carets: OtherCaret[];
}

/**
 * The race text. Rendered as a handful of spans (typed / current / upcoming, split only where a
 * caret sits) instead of one span per character, so it stays fast for 2000+ character texts.
 * Inline spans wrap exactly like plain text, so splitting never moves a line break.
 */
export const RaceText = forwardRef<RaceTextHandle, RaceTextProps>(function RaceText(
  { text, pos, wrong = [], error, idle, others = [], lines = 4, showMe = true },
  ref,
) {
  const boxRef = useRef<HTMLParagraphElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const meRef = useRef<HTMLSpanElement>(null);

  useImperativeHandle(ref, () => ({
    shake() {
      const el = boxRef.current;
      if (!el || typeof el.animate !== 'function') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      el.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-5px)' },
          { transform: 'translateX(5px)' },
          { transform: 'translateX(-3px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 180, easing: 'ease-out' },
      );
    },
  }));

  // Keep your caret on the 2nd visible line: scroll the text up line by line.
  useLayoutEffect(() => {
    const me = meRef.current;
    const inner = innerRef.current;
    const box = boxRef.current;
    if (!me || !inner || !box) return;
    // line height from CSS (phones use a smaller one)
    const lh = parseFloat(getComputedStyle(box).lineHeight) || LINE;
    const line = Math.round(me.offsetTop / lh);
    inner.style.transform = `translateY(${-Math.max(0, line - 1) * lh}px)`;
  });

  // Segment boundaries: every caret position plus the end of the current character.
  const len = text.length;
  const clampPos = (p: number) => Math.max(0, Math.min(len, Math.round(p)));
  const marks = new Map<number, Mark>();
  const markAt = (at: number): Mark => {
    let m = marks.get(at);
    if (!m) {
      m = { me: false, carets: [] };
      marks.set(at, m);
    }
    return m;
  };
  const myPos = showMe ? clampPos(pos) : 0;
  if (showMe) markAt(myPos).me = true;
  for (const o of others) markAt(clampPos(o.pos)).carets.push(o);

  const cuts = new Set<number>([0, len, ...marks.keys()]);
  if (showMe && myPos < len) cuts.add(myPos + 1);
  const wrongSet = new Set<number>();
  for (const w of wrong) {
    if (w >= myPos) continue;
    wrongSet.add(w);
    cuts.add(w);
    cuts.add(w + 1);
  }
  const sorted = [...cuts].sort((a, b) => a - b);

  const caretsAt = (at: number): ReactNode => {
    const m = marks.get(at);
    if (!m) return null;
    return (
      <>
        {m.carets.map((c) => (
          <span key={c.id} className={`rt-caret rt-caret--${c.tone}${c.faint ? ' rt-caret--faint' : ''}`} aria-hidden="true">
            {c.label && <span className={`rt-tag rt-tag--${c.tone}`}>{c.label}</span>}
          </span>
        ))}
        {m.me && <span className={`rt-caret rt-caret--me${idle ? ' anim-caret' : ''}`} aria-hidden="true" />}
      </>
    );
  };

  const parts: ReactNode[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i] ?? 0;
    const b = sorted[i + 1] ?? 0;
    if (b <= a) continue;
    const cls =
      b <= myPos
        ? wrongSet.has(a)
          ? 'rt-typed rt-wrong'
          : 'rt-typed'
        : a === myPos && showMe
          ? error
            ? 'rt-current rt-err'
            : 'rt-current'
          : 'rt-next';
    const seg = text.slice(a, b);
    if (marks.has(a)) {
      // wrap the first character so the caret sits right before it (also across line breaks)
      parts.push(
        <span key={a} className={cls}>
          <span className="rt-at" ref={marks.get(a)?.me ? meRef : undefined}>
            {caretsAt(a)}
            {seg[0]}
          </span>
          {seg.slice(1)}
        </span>,
      );
    } else {
      parts.push(
        <span key={a} className={cls}>
          {seg}
        </span>,
      );
    }
  }
  if (marks.has(len)) {
    parts.push(
      <span key="end" className="rt-at" ref={marks.get(len)?.me ? meRef : undefined}>
        {caretsAt(len)}
        {'​'}
      </span>,
    );
  }

  return (
    <p ref={boxRef} className="rt" style={{ '--rt-lines': lines } as CSSProperties} aria-label="Text to type">
      <span ref={innerRef} className="rt-inner">
        {parts}
      </span>
    </p>
  );
});
