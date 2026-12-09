import { useEffect, useState } from 'react';
import { isMuted, onMutedChange, setMuted } from '../../lib/sound';
import { setMusicOn, useMusicState } from '../../lib/music';
import { Icon, cx } from '../../ui';

/** Small speaker toggle in the bottom-left corner (saved on this laptop). */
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

/** Music on/off, shown only on screens that play background music (not during races). */
export function MusicButton() {
  const { on, wanted } = useMusicState();
  const [muted, setMutedState] = useState(isMuted);
  useEffect(() => onMutedChange(setMutedState), []);
  if (!wanted || muted) return null;
  return (
    <button
      type="button"
      className="mute-btn mute-btn--music"
      aria-pressed={!on}
      aria-label={on ? 'Music on. Turn music off' : 'Music off. Turn music on'}
      title={on ? 'Music on' : 'Music off'}
      onClick={(e) => {
        setMusicOn(!on);
        e.currentTarget.blur();
      }}
    >
      <Icon name={on ? 'music' : 'musicOff'} size={17} strokeWidth={2} />
    </button>
  );
}

/** Both sound toggles, fixed in the bottom-left corner of every player screen. */
export function SoundControls() {
  return (
    <>
      <MuteButton />
      <MusicButton />
    </>
  );
}
