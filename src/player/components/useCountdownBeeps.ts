import { useEffect } from 'react';
import { serverNow } from '../../firebase/clock';
import { countdownBeeps } from '../../lib/sound';

/** 3-2-1-GO beeps towards a shared start time (server clock). */
export function useCountdownBeeps(startAt: number, enabled = true): void {
  useEffect(() => {
    if (!enabled || !startAt) return;
    return countdownBeeps(startAt - serverNow());
  }, [startAt, enabled]);
}
