// localStorage helpers. Everything here stays on this device (solo results are never sent anywhere).

export const NAME_MAX = 24;
const KEY_NAME = 'typex.name';
/** Personal bests per settings key (difficulty+time+lang). Written by solo mode (Phase 2). */
export const KEY_SOLO_PB = 'typex.solo.pb';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage full or blocked (private mode): ignore, the game still works
  }
}

/** Trim, collapse inner whitespace and cap at NAME_MAX characters. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trimStart().slice(0, NAME_MAX);
}

export function loadName(): string {
  return cleanName(safeGet(KEY_NAME) ?? '').trim();
}

export function saveName(name: string): void {
  safeSet(KEY_NAME, cleanName(name).trim());
}

interface StoredBest {
  wpm: number;
}

function isStoredBest(v: unknown): v is StoredBest {
  return typeof v === 'object' && v !== null && typeof (v as { wpm?: unknown }).wpm === 'number';
}

/** Highest solo WPM on this laptop over all settings, or null when there is no run yet. */
export function loadOverallBestWpm(): number | null {
  const raw = safeGet(KEY_SOLO_PB);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    let best: number | null = null;
    for (const entry of Object.values(parsed)) {
      if (isStoredBest(entry) && Number.isFinite(entry.wpm) && (best === null || entry.wpm > best)) best = entry.wpm;
    }
    return best === null ? null : Math.round(best);
  } catch {
    return null;
  }
}
