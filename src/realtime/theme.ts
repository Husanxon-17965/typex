// The site's colour theme (`theme` in the database): classic (old green look) until the brand reveal,
// then brand. Everyone may read it, only admins write it.
//
// Reads go over the REST API, not the Firebase SDK: solo and home screens never open a live
// connection (the free plan allows 100 at once), they just poll this one tiny value.
// No Firebase SDK import here (the player bundle stays SDK-free); the admin write is saveTheme in admins.ts.
import { readFirebaseEnv } from '../firebase/config';

export type Theme = 'classic' | 'brand';
export const THEMES: ReadonlyArray<Theme> = ['classic', 'brand'];
/** Shown when nothing is known yet: never reveal the brand by accident. */
export const DEFAULT_THEME: Theme = 'classic';
export const THEME_POLL_MS = 5000;

export function parseTheme(v: unknown): Theme | null {
  return v === 'classic' || v === 'brand' ? v : null;
}

/** REST address of `/{path}.json` for a database URL, keeping an emulator `?ns=` query. */
export function restUrl(databaseURL: string, path: string): string {
  const url = new URL(databaseURL);
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/${path}.json`;
  return url.toString();
}

/** The theme in the database: null when unknown (not set, offline, online modes not configured). */
export async function fetchTheme(): Promise<Theme | null> {
  const env = readFirebaseEnv();
  if (!env) return null;
  try {
    const res = await fetch(restUrl(env.config.databaseURL, 'theme'), { cache: 'no-store' });
    if (!res.ok) return null;
    return parseTheme(await res.json());
  } catch {
    return null;
  }
}

/** Polls the theme (every few seconds while the page is visible, at once when it shows again). */
export function watchTheme(onTheme: (theme: Theme) => void): () => void {
  let stopped = false;
  const check = () => {
    if (document.visibilityState === 'hidden') return;
    void fetchTheme().then((t) => {
      if (!stopped && t) onTheme(t);
    });
  };
  check();
  const timer = window.setInterval(check, THEME_POLL_MS);
  document.addEventListener('visibilitychange', check);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
  };
}
