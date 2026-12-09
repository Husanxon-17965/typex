import { useEffect, useRef } from 'react';
import { typedChar } from '../../engine/keys';

export interface TypingKeyHandlers {
  /** A printable character (already normalised). */
  onChar: (ch: string) => void;
  /** Backspace; `word` is true for Ctrl/Alt+Backspace. */
  onBackspace: (word: boolean) => void;
  onTab?: () => void;
  onEscape?: () => void;
}

/**
 * Keyboard capture for typing screens: printable keys, Backspace, Tab and Esc on the window.
 * Paste and drop are blocked. Handlers may change every render (kept in a ref).
 */
export function useTypingKeys(handlers: TypingKeyHandlers, enabled = true): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const h = ref.current;
      if (e.key === 'Tab') {
        if (h.onTab) {
          e.preventDefault();
          h.onTab();
        }
        return;
      }
      if (e.key === 'Escape') {
        if (h.onEscape) {
          e.preventDefault();
          h.onEscape();
        }
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        h.onBackspace(e.ctrlKey || e.altKey || e.metaKey);
        return;
      }
      const ch = typedChar({
        key: e.key,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        metaKey: e.metaKey,
        isComposing: e.isComposing,
        altGraph: e.getModifierState?.('AltGraph') ?? false,
      });
      if (ch === null) return;
      e.preventDefault();
      h.onChar(ch);
    };
    const block = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', block);
      window.removeEventListener('drop', block);
    };
  }, [enabled]);
}
