import { useEffect } from 'react';
import { winJingle } from '../../lib/sound';
import { Confetti } from '../../ui';

const played = new Set<string>();

/** Confetti + win jingle, once per `id` (re-renders and remounts don't replay it). */
export function Celebrate({ id }: { id: string }) {
  useEffect(() => {
    if (played.has(id)) return;
    played.add(id);
    winJingle();
  }, [id]);
  return <Confetti />;
}
