import type { CSSProperties } from 'react';
import { cx } from './cx';

/** Transparent-background logo (generated from the original), so glows follow its shape. */
export const LOGO_URL = `${import.meta.env.BASE_URL}dayx-logo-alpha.png`;

interface LogoProps {
  size?: number;
  /** Decorative copies (e.g. the big hero logo) are hidden from screen readers. */
  decorative?: boolean;
  /** soft: static glow · shine: slow breathing glow (hero logos) */
  glow?: 'soft' | 'shine';
  className?: string;
  style?: CSSProperties;
}

export function Logo({ size = 44, decorative, glow, className, style }: LogoProps) {
  return (
    <img
      src={LOGO_URL}
      width={size}
      height={size}
      alt={decorative ? '' : 'IT Community DAY X'}
      aria-hidden={decorative ? true : undefined}
      className={cx('logo', glow === 'soft' && 'logo--glow', glow === 'shine' && 'logo--shine', className)}
      style={style}
      draggable={false}
      decoding="async"
    />
  );
}
