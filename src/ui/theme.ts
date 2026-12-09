// Applies the colour theme to the page: `data-theme` on <html> (tokens.css), the favicon and the logo.
// The last theme seen is kept on this device, so a reload does not flash the other look.
import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, parseTheme, type Theme } from '../realtime/theme';

const KEY = 'typex.theme';
const listeners = new Set<() => void>();

function stored(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

let current: Theme = stored() ?? DEFAULT_THEME;

/** Logo / favicon file for a theme (files in public/). */
export function logoFile(theme: Theme, alpha: boolean): string {
  return `dayx-logo${alpha ? '-alpha' : ''}${theme === 'classic' ? '-classic' : ''}.png`;
}

export function getTheme(): Theme {
  return current;
}

export function applyTheme(theme: Theme): void {
  if (theme === current && document.documentElement.dataset.theme === theme) return;
  current = theme;
  document.documentElement.dataset.theme = theme;
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) icon.href = `${import.meta.env.BASE_URL}${logoFile(theme, false)}`;
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // storage blocked: the theme still applies for this visit
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme);
}
