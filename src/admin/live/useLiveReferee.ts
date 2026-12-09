import { useEffect, useRef } from 'react';
import { duelIsOver, duelResults, type Live } from '../../cup/live';
import { serverNow } from '../../firebase/clock';
import { logMatchStarted, recordCupResult } from '../../realtime/cups';
import { publishDuelResults, setLiveChampion, setLivePhase } from '../../realtime/live';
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

  const tick = () => {
    const l = liveRef.current;
    if (!l || l.runId === 0) return;
    const now = serverNow();
    // keyed by startAt: unique per start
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
      void publish(l).catch(() => {
        done.current.results = 0;
      });
    }
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;

  // on every change of the duel (final writes arrive → results at once) and as a fallback timer
  useEffect(() => {
    tickRef.current();
  }, [live]);
  useEffect(() => {
    const id = window.setInterval(() => tickRef.current(), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
}

/**
 * Results to the laptops as fast as possible. A cup final records into the bracket first (the
 * champion comes from it); other duels show the result first and update the bracket after.
 */
async function publish(l: Live): Promise<void> {
  const res = duelResults(l);
  if (l.mode === 'test') {
    await publishDuelResults(res);
    await markTestDuelPlayed();
    return;
  }
  if (l.road.length <= 1) {
    await publishDuelResults(res, await recordCupResult(l, res));
    return;
  }
  await publishDuelResults(res);
  const champion = await recordCupResult(l, res);
  if (champion) await setLiveChampion(champion); // rare: only one player left after an early round
}
