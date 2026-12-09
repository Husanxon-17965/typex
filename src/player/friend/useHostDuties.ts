import { useEffect, useRef } from 'react';
import { serverNow } from '../../firebase/clock';
import { claimHost, publishResults, setPhase, setPlayerFlags, startRace } from '../../realtime/rooms';
import {
  AUTO_START_MS,
  computeResults,
  nextHost,
  playerOf,
  raceIsOver,
  readyState,
  rematchState,
  type Room,
} from '../../rooms/room';

const TICK_MS = 250;

/**
 * Room jobs that need one client to act:
 * - every player: take over as host when the host is gone (the one who joined first does it),
 *   and reset their own ready / rematch flags when the phase moves on,
 * - the host: auto-start 3 s after everyone is ready, start the rematch when everyone wants it,
 *   mark the race running, and publish results when the race is over.
 * Returns when auto-start fires (server ms), or null.
 */
export function useHostDuties(room: Room, uid: string): number | null {
  const roomRef = useRef(room);
  roomRef.current = room;
  const done = useRef({ claimFor: '', running: 0, results: 0, started: '' });
  const readySince = useRef<number | null>(null);

  const isHost = room.hostUid === uid;
  const all = readyState(room).all;
  if (room.phase === 'lobby' && all) {
    readySince.current ??= serverNow();
  } else {
    readySince.current = null;
  }

  // my own flags
  const me = playerOf(room, uid);
  const resetReady = !!me?.ready && room.phase !== 'lobby';
  const resetRematch = !!me?.wantsRematch && room.phase !== 'results';
  useEffect(() => {
    if (!resetReady && !resetRematch) return;
    const flags: { ready?: boolean; wantsRematch?: boolean } = {};
    if (resetReady) flags.ready = false;
    if (resetRematch) flags.wantsRematch = false;
    void setPlayerFlags(room.code, uid, flags).catch(() => undefined);
  }, [resetReady, resetRematch, room.code, uid]);

  // host hand-over
  const heir = nextHost(room);
  useEffect(() => {
    if (heir !== uid || done.current.claimFor === room.hostUid) return;
    done.current.claimFor = room.hostUid;
    void claimHost(room.code, uid).catch(() => {
      done.current.claimFor = '';
    });
  }, [heir, uid, room.code, room.hostUid]);

  // host loop: on every room change (final writes arrive → results at once) and every 250 ms
  const tick = () => {
    if (roomRef.current.hostUid !== uid) return;
    const r = roomRef.current;
    const now = serverNow();
    const startKey = `${r.raceNo}:${r.phase}`;
    const start = () => {
      if (done.current.started === startKey) return;
      done.current.started = startKey;
      void startRace(r).catch(() => {
        done.current.started = '';
      });
    };
    if (r.phase === 'lobby' && readySince.current !== null && now - readySince.current >= AUTO_START_MS) {
      if (readyState(r).all) start();
    } else if (r.phase === 'results' && rematchState(r).all) {
      start();
    } else if (r.phase === 'countdown' && now >= r.startAt && done.current.running !== r.raceNo) {
      done.current.running = r.raceNo;
      void setPhase(r.code, 'running').catch(() => undefined);
    }
    if (raceIsOver(r, now) && done.current.results !== r.raceNo) {
      done.current.results = r.raceNo;
      void publishResults(r, computeResults(r)).catch(() => {
        done.current.results = 0;
      });
    }
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;
  useEffect(() => {
    tickRef.current();
  }, [room]);
  useEffect(() => {
    if (!isHost) return;
    const id = window.setInterval(() => tickRef.current(), TICK_MS);
    return () => window.clearInterval(id);
  }, [isHost]);

  return readySince.current === null ? null : readySince.current + AUTO_START_MS;
}
