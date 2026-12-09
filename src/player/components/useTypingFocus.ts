import { useEffect, useState, type RefObject } from 'react';
import { isTouchTyping } from './useTypingKeys';

export interface TypingFocus {
  /** keys reach the game: window focused, and on touch devices the typing field too (keyboard open) */
  focused: boolean;
  /**
   * Focus the typing field. Call it from a tap/click (phones open their keyboard only then); from a
   * mousedown pass the event, so the browser does not move focus off the field right after.
   */
  refocus: (e?: { preventDefault: () => void }) => void;
  /** text for the "focus me" overlay */
  label: string;
}

/**
 * Laptops: the window must have focus. Phones: the keyboard opens only when the hidden typing field
 * is focused from a tap, so until then the screen shows "Tap here to type".
 */
export function useTypingFocus(inputRef: RefObject<HTMLInputElement | null>): TypingFocus {
  const [touch] = useState(isTouchTyping);
  const [windowFocused, setWindowFocused] = useState(true);
  const [fieldFocused, setFieldFocused] = useState(false);

  useEffect(() => {
    const onBlur = () => setWindowFocused(false);
    const onFocus = () => setWindowFocused(true);
    const onFocusIn = () => setFieldFocused(document.activeElement === inputRef.current);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusIn);
    // Phones: no focus without a tap (it would focus the field with the keyboard closed).
    if (!touch) inputRef.current?.focus();
    setFieldFocused(document.activeElement === inputRef.current);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusIn);
    };
  }, [inputRef, touch]);

  return {
    focused: windowFocused && (!touch || fieldFocused),
    refocus: (e) => {
      e?.preventDefault();
      const el = inputRef.current;
      if (!el) return;
      // a field that is focused with its keyboard closed (Android back button) only reopens on a new focus
      if (touch && document.activeElement === el) el.blur();
      el.focus();
      setWindowFocused(true);
    },
    label: touch ? 'Tap here to type' : 'Click here to focus',
  };
}
