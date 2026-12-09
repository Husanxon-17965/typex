import { useEffect, useRef } from 'react';
import { duelIsOver, duelResults, type Live } from '../../cup/live';
import { serverNow } from '../../firebase/clock';
import { logMatchStarted, recordCupResult } from '../../realtime/cups';
import { publishDuelResults, setLivePhase } from '../../realtime/live';
import { markTestDuelPlayed } from '../../realtime/stations';

const TICK_MS = 250;

/**
 * The admin client is the referee of the live duel (PLAN §7): it marks the duel running at the
 * start time and writes the results when both finished or the time ran out (+1.5 s). Cup duels:
 * the result goes into the bracket too.
 * Mounted on every admin page, so a duel finishes whichever page is open.
 */
export function useLiveReferee(live: Live | null): void {
  const liveRef = useRef(live);
  liveRef.current = live;
  const done = useRef({ running: 0, results: 0 });

  useEffect(() => {
    const id = window.setInterval(() => {
      const l = liveRef.current;
      if (!l || l.runId === 0) return;
      const now = serverNow();
      // keyed by startAt: unique per start (runId starts at 1 again for every newly loaded duel)
      if (l.phase === 'countdown' && now >= l.startAt && done.current.running !== l.startAt) {
        done.current.running = l.startAt;
        void setLivePhase('running')
          .then(() => logMatchStarted(l))
          .catch(() => {
            done.current.running = 0;
          });
      }
      if (duelIsOver(l, now) && done.current.results !== l.startAt) {
        done.current.results = l.startAt;
        const res = duelResults(l);
        void (l.mode === 'cup' ? recordCupResult(l, res) : Promise.resolve(null))
          .then((champion) => publishDuelResults(res, champion))
          .then(() => (l.mode === 'test' ? markTestDuelPlayed() : undefined))
          .catch(() => {
            done.current.results = 0;
          });
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);
}
