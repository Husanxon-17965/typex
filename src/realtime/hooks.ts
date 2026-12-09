import { useEffect, useState } from 'react';
import type { Room } from '../rooms/room';
import { startPlayerPresence, watchAdminOnline, watchOnlinePlayers, type OnlinePlayer } from './presence';
import { keepRoomPresence, watchRoom } from './rooms';

/** Marks this player online while mounted. */
export function usePlayerPresence(uid: string | null, name: string): void {
  useEffect(() => {
    if (!uid) return;
    return startPlayerPresence(uid, name);
  }, [uid, name]);
}

export function useOnlinePlayers(enabled: boolean): OnlinePlayer[] {
  const [players, setPlayers] = useState<OnlinePlayer[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return watchOnlinePlayers(setPlayers);
  }, [enabled]);
  return players;
}

/** null until known. */
export function useAdminOnline(enabled: boolean): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return watchAdminOnline(setOnline);
  }, [enabled]);
  return online;
}

export type RoomState = { status: 'loading' } | { status: 'missing' } | { status: 'error' } | { status: 'ready'; room: Room };

/** Live room state for `rooms/{code}`. */
export function useRoom(code: string | null): RoomState {
  const [state, setState] = useState<RoomState>({ status: 'loading' });
  useEffect(() => {
    if (!code) {
      setState({ status: 'missing' });
      return;
    }
    setState({ status: 'loading' });
    return watchRoom(
      code,
      (room) => setState(room ? { status: 'ready', room } : { status: 'missing' }),
      () => setState({ status: 'error' }),
    );
  }, [code]);
  return state;
}

/** Marks this player online in the room while mounted and `joined`. */
export function useRoomPresence(code: string, uid: string, joined: boolean): void {
  useEffect(() => {
    if (!joined) return;
    return keepRoomPresence(code, uid);
  }, [code, uid, joined]);
}
