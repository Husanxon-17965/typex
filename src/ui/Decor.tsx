import type { CSSProperties } from 'react';
import { cx } from './cx';

export interface DecorPiece {
  w: number;
  h: number;
  color: string;
}

interface DecorBarsProps {
  pieces: ReadonlyArray<DecorPiece>;
  align?: 'flex-start' | 'flex-end';
  gap?: number;
  className?: string;
  style?: CSSProperties;
}

/** Vertical bars + small squares from the logo, used as corner decoration. */
export function DecorBars({ pieces, align = 'flex-end', gap = 10, className, style }: DecorBarsProps) {
  return (
    <div aria-hidden="true" className={cx('decor', className)} style={{ alignItems: align, gap, ...style }}>
      {pieces.map((p, i) => (
        <span key={i} style={{ width: p.w, height: p.h, background: p.color }} />
      ))}
    </div>
  );
}
