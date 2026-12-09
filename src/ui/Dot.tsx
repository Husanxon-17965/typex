import { cx } from './cx';

export type DotTone = 'teal' | 'cyan' | 'purple' | 'alert' | 'amber' | 'off';

interface DotProps {
  tone?: DotTone;
  size?: number;
  /** Slow pulse (waiting / live). */
  pulse?: boolean;
  className?: string;
}

export function Dot({ tone = 'teal', size = 8, pulse, className }: DotProps) {
  return (
    <span
      aria-hidden="true"
      className={cx('dot', `dot--${tone}`, pulse && 'anim-dot', className)}
      style={{ width: size, height: size }}
    />
  );
}
