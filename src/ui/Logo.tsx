import type { CSSProperties } from 'react';
import { cx } from './cx';
import { logoFile, useTheme } from './theme';

interface LogoProps {
  size?: number;
  /** Decorative copies (e.g. the big hero logo) are hidden from screen readers. */
  decorative?: boolean;
  /** soft: static glow · shine: slow breathing glow (hero logos) */
  glow?: 'soft' | 'shine';
  className?: string;
  style?: CSSProperties;
}

/** Transparent-background logo (generated from the original), so glows follow its shape. Follows the theme. */
export function Logo({ size = 44, decorative, glow, className, style }: LogoProps) {
  const theme = useTheme();
  return (
    <img
      src={`${import.meta.env.BASE_URL}${logoFile(theme, true)}`}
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
