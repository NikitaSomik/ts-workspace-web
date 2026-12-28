import { useEffect, useRef, type RefObject } from 'react';

/**
 * Moves the focus to what an answer has brought, unless the user has gone on to something else
 * while waiting: only from the place given, or when what was focused is no longer there or goes
 * away, as a question does that has been answered and is closing.
 */
export function moveFocus({ to, from }: { to: HTMLElement; from: Element | null }) {
  const focused = document.activeElement;
  if (
    focused === null ||
    focused === document.body ||
    from?.contains(focused) === true ||
    focused.closest('[role="alertdialog"][data-closed]') !== null
  ) {
    to.focus({ preventScroll: true });
  }
}

/** The control of a form that the user has just opened: it takes the focus. */
export function useFirstControl<Control extends HTMLElement>(): RefObject<Control | null> {
  const control = useRef<Control>(null);
  useEffect(() => {
    control.current?.focus();
  }, []);
  return control;
}
