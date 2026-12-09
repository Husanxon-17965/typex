import { useEffect, useRef } from 'react';
import { diffInput, INPUT_SENTINEL, typedChar } from '../../engine/keys';

export interface TypingKeyHandlers {
  /** A printable character (already normalised). */
  onChar: (ch: string) => void;
  /** Backspace; `word` is true for Ctrl/Alt+Backspace. */
  onBackspace: (word: boolean) => void;
  onTab?: () => void;
  onEscape?: () => void;
}

/** Marks the hidden typing field (TypingInput). */
export const TYPING_INPUT_ATTR = 'data-typing-input';

/**
 * Phones and tablets (touch is the main pointer): text comes from the on-screen keyboard through the
 * hidden typing field. Laptops (also touch-screen laptops, whose main pointer is the mouse) use key presses.
 */
export function isTouchTyping(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

function isTypingInput(t: EventTarget | null): t is HTMLInputElement {
  return t instanceof HTMLInputElement && t.hasAttribute(TYPING_INPUT_ATTR);
}

/** Back to just the sentinel, caret at the end (between words, never while a word is being composed). */
function resetField(el: HTMLInputElement): void {
  el.value = INPUT_SENTINEL;
  el.setSelectionRange(INPUT_SENTINEL.length, INPUT_SENTINEL.length);
}

/**
 * Keyboard capture for typing screens: printable keys, Backspace, Tab and Esc on the window.
 * On touch devices, characters and Backspace come from the typing field's value instead (phone
 * keyboards do not report real keys). Paste and drop are blocked. Handlers may change every render.
 */
export function useTypingKeys(handlers: TypingKeyHandlers, enabled = true): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!enabled) return;
    const touch = isTouchTyping();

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
      // touch: the field's input event reports it (handling the key too would count it twice)
      if (touch && isTypingInput(e.target)) return;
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

    // ---- touch: read the typing field ----
    const prev = new WeakMap<HTMLInputElement, string>();
    let composing = false;
    const tidy = (el: HTMLInputElement) => {
      const v = el.value;
      if (!composing && (v.endsWith(' ') || v.length > 24 || !v.startsWith(INPUT_SENTINEL))) resetField(el);
      prev.set(el, el.value);
    };
    const onInput = (e: Event) => {
      const el = e.target;
      if (!isTypingInput(el)) return;
      const { back, chars } = diffInput(prev.get(el) ?? INPUT_SENTINEL, el.value);
      const h = ref.current;
      for (let i = 0; i < back; i++) h.onBackspace(false);
      for (const ch of chars) h.onChar(ch);
      tidy(el);
    };
    const onFocus = (e: Event) => {
      const el = e.target;
      if (!isTypingInput(el)) return;
      composing = false;
      resetField(el);
      prev.set(el, el.value);
    };
    const onCompStart = () => {
      composing = true;
    };
    const onCompEnd = (e: Event) => {
      composing = false;
      if (isTypingInput(e.target)) tidy(e.target);
    };

    const block = (e: Event) => e.preventDefault();
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', block);
    window.addEventListener('drop', block);
    if (touch) {
      window.addEventListener('input', onInput, true);
      window.addEventListener('focusin', onFocus, true);
      window.addEventListener('compositionstart', onCompStart, true);
      window.addEventListener('compositionend', onCompEnd, true);
      const active = document.activeElement;
      if (isTypingInput(active)) {
        resetField(active);
        prev.set(active, active.value);
      }
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', block);
      window.removeEventListener('drop', block);
      window.removeEventListener('input', onInput, true);
      window.removeEventListener('focusin', onFocus, true);
      window.removeEventListener('compositionstart', onCompStart, true);
      window.removeEventListener('compositionend', onCompEnd, true);
    };
  }, [enabled]);
}
