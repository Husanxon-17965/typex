import type { ReactNode } from 'react';
import { cx } from './cx';

interface KbdProps {
  children: ReactNode;
  /** Dark outline for use on a filled cyan button. */
  onPrimary?: boolean;
  className?: string;
}

export function Kbd({ children, onPrimary, className }: KbdProps) {
  return <kbd className={cx('kbd', onPrimary && 'kbd--on-primary', className)}>{children}</kbd>;
}
