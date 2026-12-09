import { useEffect, useState } from 'react';
import { startPlayerPresence, watchAdminOnline, watchOnlinePlayers, type OnlinePlayer } from './presence';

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
