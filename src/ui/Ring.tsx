import type { CSSProperties } from 'react';
import { cx } from './cx';

interface RingProps {
  size: number;
  /** Inner edge of the ring in % of the radius (design uses 62 or 66). */
  inner?: number;
  /** Outer edge in % (design uses 70). */
  outer?: number;
  /** Slow rotation (stops with prefers-reduced-motion). */
  spin?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Segmented ring from the DAY X logo. Always decorative. */
export function Ring({ size, inner = 62, outer = 70, spin, className, style }: RingProps) {
  const vars = {
    width: size,
    height: size,
    '--ring-in': `${inner}%`,
    '--ring-out': `${outer}%`,
    ...style,
  } as CSSProperties;
  return <div aria-hidden="true" className={cx('ring', spin && 'ring--spin', className)} style={vars} />;
}
