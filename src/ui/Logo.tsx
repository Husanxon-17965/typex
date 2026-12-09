import type { CSSProperties } from 'react';

export const LOGO_URL = `${import.meta.env.BASE_URL}dayx-logo.png`;

interface LogoProps {
  size?: number;
  /** Decorative copies (e.g. the big hero logo) are hidden from screen readers. */
  decorative?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Logo({ size = 44, decorative, className, style }: LogoProps) {
  return (
    <img
      src={LOGO_URL}
      width={size}
      height={size}
      alt={decorative ? '' : 'IT Community DAY X'}
      aria-hidden={decorative ? true : undefined}
      className={className}
      style={style}
      draggable={false}
    />
  );
}
