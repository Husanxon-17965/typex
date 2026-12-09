import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import { Kbd } from './Kbd';
import { cx } from './cx';

export type ButtonTone = 'cyan' | 'teal' | 'purple' | 'alert' | 'neutral';
export type ButtonVariant = 'solid' | 'outline';
/** xl 72px · lg 60px · md 52px · sm 46px high */
export type ButtonSize = 'xl' | 'lg' | 'md' | 'sm';

interface StyleProps {
  tone?: ButtonTone;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 'between' puts the label left and the hint/arrow right (mode cards, primary CTAs). */
  align?: 'between' | 'center' | 'start';
  block?: boolean;
  /** Keyboard hint shown on the right, e.g. "Enter". */
  kbd?: string;
  /** Icon after the label (e.g. arrowRight). */
  icon?: IconName;
  /** Icon before the label (e.g. play, check). */
  leadingIcon?: IconName;
  glow?: boolean;
  className?: string;
  children: ReactNode;
}

export function buttonClass({
  tone = 'cyan',
  variant = 'solid',
  size = 'lg',
  align = 'center',
  block,
  glow,
  className,
}: Omit<StyleProps, 'children' | 'kbd' | 'icon' | 'leadingIcon'>) {
  return cx(
    'btn',
    `btn--${variant}`,
    `btn--${tone}`,
    `btn--${size}`,
    `btn--align-${align}`,
    block && 'btn--block',
    glow && 'btn--glow',
    className,
  );
}

function Inner({ kbd, icon, leadingIcon, variant = 'solid', children }: StyleProps) {
  const iconSize = 20;
  return (
    <>
      <span className="btn__label">
        {leadingIcon && <Icon name={leadingIcon} size={iconSize} strokeWidth={2.4} />}
        {children}
      </span>
      {kbd && <Kbd onPrimary={variant === 'solid'}>{kbd}</Kbd>}
      {icon && <Icon name={icon} size={iconSize} strokeWidth={2.4} />}
    </>
  );
}

type ButtonProps = StyleProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>;

export function Button(props: ButtonProps) {
  const { tone, variant, size, align, block, glow, className, kbd, icon, leadingIcon, children, type, ...rest } =
    props;
  return (
    <button
      type={type ?? 'button'}
      className={buttonClass({ tone, variant, size, align, block, glow, className })}
      {...rest}
    >
      <Inner kbd={kbd} icon={icon} leadingIcon={leadingIcon} variant={variant}>
        {children}
      </Inner>
    </button>
  );
}

type ButtonLinkProps = StyleProps & { to: string } & Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    'children' | 'className' | 'href'
  >;

/** A router link that looks like a button (navigation = link, action = button). */
export function ButtonLink(props: ButtonLinkProps) {
  const { tone, variant, size, align, block, glow, className, kbd, icon, leadingIcon, children, to, ...rest } = props;
  return (
    <Link to={to} className={buttonClass({ tone, variant, size, align, block, glow, className })} {...rest}>
      <Inner kbd={kbd} icon={icon} leadingIcon={leadingIcon} variant={variant}>
        {children}
      </Inner>
    </Link>
  );
}
