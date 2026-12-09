import { useEffect, useState } from 'react';
import type { Live, Seat, Station } from '../cup/live';
import type { Room } from '../rooms/room';
import type { Cup } from '../cup/bracket';
import { watchActiveCup, watchCupLog, type LogEntry } from './cups';
import { watchLive } from './live';
import { watchCupConfig, watchStations, type CupConfig } from './stations';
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

/** Both stations, live. */
export function useStations(enabled = true): Partial<Record<Seat, Station>> {
  const [stations, setStations] = useState<Partial<Record<Seat, Station>>>({});
  useEffect(() => {
    if (!enabled) return;
    return watchStations(setStations);
  }, [enabled]);
  return stations;
}

/** The live duel (null until the first read). */
export function useLive(enabled = true): Live | null {
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return watchLive(setLive);
  }, [enabled]);
  return live;
}

/** Admin only: the cup code config. undefined while loading, null when there is no code yet. */
export function useCupConfig(): CupConfig | null | undefined {
  const [config, setConfig] = useState<CupConfig | null | undefined>(undefined);
  useEffect(() => watchCupConfig(setConfig), []);
  return config;
}

/** Admin only: the active cup. undefined while loading, null when there is none. */
export function useActiveCup(): Cup | null | undefined {
  const [cup, setCup] = useState<Cup | null | undefined>(undefined);
  useEffect(() => watchActiveCup(setCup), []);
  return cup;
}

/** Admin only: the newest activity of a cup first. */
export function useCupLog(cupId: string | null): LogEntry[] {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  useEffect(() => {
    setEntries([]);
    if (!cupId) return;
    return watchCupLog(cupId, setEntries);
  }, [cupId]);
  return entries;
}
