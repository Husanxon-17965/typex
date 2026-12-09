// The last race settings this device used as host (next room starts with them). localStorage only.
import { FRIEND_DURATIONS, type RoomSettings } from '../../rooms/room';

const KEY = 'typex.friend.settings';

export function loadRoomSettings(): RoomSettings | null {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    if (typeof v !== 'object' || v === null) return null;
    const { difficulty, duration, lang } = v as Record<string, unknown>;
    if (difficulty !== 'easy' && difficulty !== 'average' && difficulty !== 'hard') return null;
    if (lang !== 'en' && lang !== 'uz') return null;
    if (!FRIEND_DURATIONS.some((d) => d === duration)) return null;
    return { difficulty, duration: duration as number, lang };
  } catch {
    return null;
  }
}

export function saveRoomSettings(s: RoomSettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}
