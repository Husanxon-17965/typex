import { useEffect, useState } from 'react';
import { isMuted, onMutedChange, setMuted } from '../../lib/sound';
import { Icon, cx } from '../../ui';

/** Small speaker toggle in the corner of race screens (saved on this laptop). */
export function MuteButton({ className }: { className?: string }) {
  const [muted, setState] = useState(isMuted);
  useEffect(() => onMutedChange(setState), []);
  return (
    <button
      type="button"
      className={cx('mute-btn', className)}
      aria-pressed={muted}
      aria-label={muted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
      onClick={(e) => {
        setMuted(!muted);
        e.currentTarget.blur(); // keep keyboard focus for typing
      }}
    >
      <Icon name={muted ? 'muted' : 'volume'} size={18} strokeWidth={2} />
    </button>
  );
}
