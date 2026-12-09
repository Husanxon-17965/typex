import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

export const STAGE_W = 1440;
export const STAGE_H = 900;

/** Scale that fits the 1440×900 design canvas into the viewport without cutting anything off. */
export function fitScale(viewportW: number, viewportH: number, w = STAGE_W, h = STAGE_H): number {
  if (viewportW <= 0 || viewportH <= 0) return 1;
  return Math.min(viewportW / w, viewportH / h);
}

/**
 * Phones, small tablets and landscape phones get a scrolling one-column layout instead of the
 * scaled 1440×900 canvas (which would be far too small to read there). Laptops never do.
 */
export function isPhoneLayout(viewportW: number, viewportH: number): boolean {
  if (viewportW <= 0 || viewportH <= 0) return false;
  return viewportW < 900 || viewportH < 500;
}

export interface StageLayout {
  /** true: phone layout (no zoom, page scrolls, screens restyle via `.stage--phone`) */
  phone: boolean;
  scale: number;
  /** Canvas size in design pixels (always ≥ 1440×900, fills the whole viewport). */
  width: number;
  height: number;
  /** Extra design pixels on each side (left/right and top/bottom). */
  extraX: number;
  extraY: number;
}

/**
 * The canvas always fills the window. The axis that limits the scale is exactly 1440 or 900 design
 * pixels; the other axis gets extra room, which screens use for full-bleed backgrounds (and to
 * keep the header at the top and the footer at the bottom).
 */
export function stageLayout(viewportW: number, viewportH: number): StageLayout {
  if (isPhoneLayout(viewportW, viewportH)) {
    return { phone: true, scale: 1, width: viewportW, height: viewportH, extraX: 0, extraY: 0 };
  }
  const scale = fitScale(viewportW, viewportH);
  const width = viewportW > 0 ? viewportW / scale : STAGE_W;
  const height = viewportH > 0 ? viewportH / scale : STAGE_H;
  return {
    phone: false,
    scale,
    width,
    height,
    extraX: Math.max(0, (width - STAGE_W) / 2),
    extraY: Math.max(0, (height - STAGE_H) / 2),
  };
}

function useStageLayout(): StageLayout {
  const read = () =>
    typeof window === 'undefined' ? stageLayout(STAGE_W, STAGE_H) : stageLayout(window.innerWidth, window.innerHeight);
  const [layout, setLayout] = useState(read);
  useEffect(() => {
    const onResize = () => setLayout(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return layout;
}

/** true while the window gets the phone layout (follows resizes and rotation) */
export function usePhoneLayout(): boolean {
  return useStageLayout().phone;
}

interface StageProps {
  children: ReactNode;
  /** Full-bleed decoration behind the content (rings, glows, corner bars). Spans the whole window. */
  backdrop?: ReactNode;
  /** Optional class on the canvas (screen-specific backgrounds). */
  className?: string;
  label?: string;
}

/**
 * Player screens are designed on a fixed 1440×900 canvas. The Stage zooms that canvas to fit the
 * window and fills the rest, so there are never black bars.
 *
 * - Content lives in `.stage__box`: 1440 wide (centered), full window height.
 *   Things anchored with `top` stay at the top, with `bottom` stay at the bottom.
 * - Screens add `var(--gy)` (half the extra height) to the `top` of their middle section to keep it
 *   vertically centered. At exactly 1440×900, `--gx` and `--gy` are 0 = the design 1:1.
 * - CSS `zoom` (not transform) so text and images are rendered sharp at every size.
 */
export function Stage({ children, backdrop, className, label }: StageProps) {
  const { phone, scale, width, height, extraX, extraY } = useStageLayout();
  const classes = ['stage', phone && 'stage--phone', className].filter(Boolean).join(' ');
  if (phone) {
    return (
      <div className="stage-viewport stage-viewport--phone">
        <main className={classes} aria-label={label}>
          {backdrop && (
            <div className="stage__backdrop" aria-hidden="true">
              {backdrop}
            </div>
          )}
          <div className="stage__box">{children}</div>
        </main>
      </div>
    );
  }
  const style = {
    zoom: scale,
    width,
    height,
    '--gx': `${extraX}px`,
    '--gy': `${extraY}px`,
  } as CSSProperties;
  return (
    <div className="stage-viewport">
      <main className={classes} aria-label={label} style={style}>
        {backdrop && (
          <div className="stage__backdrop" aria-hidden="true">
            {backdrop}
          </div>
        )}
        <div className="stage__box">{children}</div>
      </main>
    </div>
  );
}
