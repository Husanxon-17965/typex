import type { InputHTMLAttributes } from 'react';
import { cx } from './cx';

interface PrefixInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  /** Short prefix shown left, e.g. "A" or "B". */
  prefix: string;
  tone?: 'cyan' | 'purple';
  label: string;
  className?: string;
}

/** Name input with a seat letter (admin "Add a duel", style kit). */
export function PrefixInput({ prefix, tone = 'cyan', label, className, ...rest }: PrefixInputProps) {
  return (
    <label className={cx('prefix-input', `prefix-input--${tone}`, className)}>
      <span className="prefix-input__prefix" aria-hidden="true">
        {prefix}
      </span>
      <input aria-label={label} spellCheck={false} autoComplete="off" {...rest} />
    </label>
  );
}
