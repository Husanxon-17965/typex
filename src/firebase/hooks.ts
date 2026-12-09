// React hooks over the Firebase layer. Components use these, never the SDK directly.
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { getFirebase } from './app';
import { ensureSignedIn } from './auth';
import { getClockState, onClockChange, serverNow, startClockSync, type ClockState } from './clock';
import { bannerVisible, watchConnected } from './presence';

export type SignInState =
  | { status: 'off' }
  | { status: 'loading' }
  | { status: 'ready'; user: User }
  | { status: 'error'; message: string };

/** Signs in anonymously (if needed) and returns the user. 'off' when Firebase is not configured. */
export function useAnonymousUser(): SignInState {
  const [state, setState] = useState<SignInState>(() =>
    getFirebase() ? { status: 'loading' } : { status: 'off' },
  );
  useEffect(() => {
    if (!getFirebase()) return;
    let alive = true;
    ensureSignedIn().then(
      (user) => alive && setState({ status: 'ready', user }),
      () => alive && setState({ status: 'error', message: 'Could not connect. Check the internet and reload.' }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Grace time before showing the banner when the very first connect is slow. */
export const BANNER_GRACE_MS = 2500;

/** True while the "Connection lost — reconnecting…" banner should show. */
export function useConnectionLost(): boolean {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [ever, setEver] = useState(false);
  const [graceOver, setGraceOver] = useState(false);
  useEffect(() => {
    if (!getFirebase()) return;
    const off = watchConnected((c) => {
      setConnected(c);
      if (c) setEver(true);
    });
    const t = window.setTimeout(() => setGraceOver(true), BANNER_GRACE_MS);
    return () => {
      off();
      window.clearTimeout(t);
    };
  }, []);
  if (!getFirebase()) return false;
  return bannerVisible(connected, ever, graceOver);
}

/** Keeps the server clock synced while mounted and returns its state. */
export function useClockSync(uid: string | null): ClockState {
  const [state, setState] = useState(getClockState);
  useEffect(() => onClockChange(setState), []);
  useEffect(() => {
    if (!uid || !getFirebase()) return;
    return startClockSync(uid);
  }, [uid]);
  return state;
}

/** Server time, refreshed every `everyMs`. */
export function useServerNow(everyMs: number): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = window.setInterval(() => setNow(serverNow()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}
