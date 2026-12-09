import type { ReactNode } from 'react';
import { cx } from './cx';

export type ChipTone = 'neutral' | 'cyan' | 'purple' | 'teal' | 'alert' | 'solid-cyan' | 'solid-purple';

interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  /** sm: 5×10 · md: 6×12 · lg: 8×14 */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Chip({ children, tone = 'neutral', size = 'md', className }: ChipProps) {
  return <span className={cx('chip', `chip--${tone}`, `chip--${size}`, className)}>{children}</span>;
}
