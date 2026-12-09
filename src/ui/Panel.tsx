import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type PanelTone = 'default' | 'cyan' | 'teal' | 'purple' | 'dashed' | 'plain';

interface PanelProps extends HTMLAttributes<HTMLElement> {
  tone?: PanelTone;
  as?: 'section' | 'div' | 'aside';
  children: ReactNode;
}

/** Card surface. Tinted tones use the gradient + coloured border from the design. */
export function Panel({ tone = 'default', as: Tag = 'section', className, children, ...rest }: PanelProps) {
  return (
    <Tag className={cx('panel', `panel--${tone}`, className)} {...rest}>
      {children}
    </Tag>
  );
}
