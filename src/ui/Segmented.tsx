import { useRef, type KeyboardEvent } from 'react';
import { cx } from './cx';

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string | number> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** cyan (solo, admin) or teal (friend lobby) */
  tone?: 'cyan' | 'teal';
  /** lg: 56px buttons (solo setup) · md: 44px */
  size?: 'lg' | 'md';
  /** Track background: panel-2 (solo), night (lobby), panel (admin/kit) */
  surface?: 'panel' | 'panel-2' | 'night';
  disabled?: boolean;
  className?: string;
}

/** Single choice control, keyboard friendly (arrow keys move and select, like a radio group). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  tone = 'cyan',
  size = 'md',
  surface = 'panel',
  disabled,
  className,
}: SegmentedProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + options.length) % options.length;
    const opt = options[next];
    if (!opt) return;
    onChange(opt.value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cx('seg', `seg--${tone}`, `seg--${size}`, `seg--on-${surface}`, className)}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt, i) => {
        const selected = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={disabled}
            className={cx('seg__opt', selected && 'seg__opt--on')}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
