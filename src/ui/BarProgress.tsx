import { cx } from './cx';

export type BarTone = 'cyan' | 'purple' | 'teal' | 'ice';

interface BarProgressProps {
  /** 0..1 */
  value: number;
  tone?: BarTone;
  height?: number;
  label: string;
  className?: string;
}

export function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

/** Striped bar progress from the logo (6px bar, 4px gap). */
export function BarProgress({ value, tone = 'cyan', height = 22, label, className }: BarProgressProps) {
  const v = clamp01(value);
  return (
    <div
      className={cx('bars', className)}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
    >
      <div className={cx('bars__fill', `bars__fill--${tone}`)} style={{ right: `${(1 - v) * 100}%` }} />
    </div>
  );
}
