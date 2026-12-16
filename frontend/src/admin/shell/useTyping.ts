import { useEffect, useState } from 'react';

/** The bar comes back a moment after a field loses focus: a tap on "Save" lands before the layout moves. */
export const SHOW_BAR_DELAY_MS = 300;

function isField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * True while a text field has focus (on a phone the keyboard is open): the bottom bar hides at once.
 * It shows again only after [SHOW_BAR_DELAY_MS], so a tap that blurs the field does not move the button under it.
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    let timer = 0;
    function onIn(event: FocusEvent) {
      if (!isField(event.target)) return;
      window.clearTimeout(timer);
      setTyping(true);
    }
    function onOut(event: FocusEvent) {
      if (!isField(event.target) || isField(event.relatedTarget)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTyping(false), SHOW_BAR_DELAY_MS);
    }
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
    };
  }, []);
  return typing;
}
