import { useEffect, useState, type ReactNode } from 'react';

export const STAGE_W = 1440;
export const STAGE_H = 900;

/** Scale that fits the 1440×900 design canvas into the viewport without cutting anything off. */
export function fitScale(viewportW: number, viewportH: number, w = STAGE_W, h = STAGE_H): number {
  if (viewportW <= 0 || viewportH <= 0) return 1;
  return Math.min(viewportW / w, viewportH / h);
}

function useViewportScale(): number {
  const read = () => (typeof window === 'undefined' ? 1 : fitScale(window.innerWidth, window.innerHeight));
  const [scale, setScale] = useState(read);
  useEffect(() => {
    const onResize = () => setScale(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

interface StageProps {
  children: ReactNode;
  /** Optional class on the 1440×900 canvas (screen-specific backgrounds). */
  className?: string;
  label?: string;
}

/**
 * Player screens are designed on a fixed 1440×900 canvas. The Stage scales that canvas to fit the
 * window (letterboxed on black), so every screen keeps the exact design layout at any laptop size.
 */
export function Stage({ children, className, label }: StageProps) {
  const scale = useViewportScale();
  return (
    <div className="stage-viewport">
      <div className="stage-frame" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
        <main
          className={className ? `stage ${className}` : 'stage'}
          aria-label={label}
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
