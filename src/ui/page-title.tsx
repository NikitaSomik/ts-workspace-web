import { useEffect, useLayoutEffect, useRef } from 'react';
import { moveFocus } from './focus';

type TitleProps = { children: string };

/**
 * The heading of a page and the title of its tab. A page that replaces another without a load is
 * not announced by itself, so the heading takes the focus, and the keyboard goes on from there.
 * A heading that only changes its words leaves the focus with what changed them.
 */
export function PageTitle({ children }: TitleProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  // Before the effects of a panel that opens with its page: the panel has the last word.
  useLayoutEffect(() => {
    // An open panel names the tab, whatever becomes of the page beside it.
    if (document.querySelector('[data-panel] h2') === null) {
      document.title = tabTitle(children);
    }
  }, [children]);

  useLayoutEffect(() => {
    // A page may come after the panel beside it, where the user is already.
    if (!document.activeElement?.closest('[data-panel]')) {
      heading.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <h1
      ref={heading}
      className="text-2xl font-semibold tracking-tight wrap-anywhere outline-none"
      tabIndex={-1}
    >
      {children}
    </h1>
  );
}

/** The heading of a panel beside a page: the tab is named after it while the panel is open. */
export function PanelTitle({ children }: TitleProps) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = tabTitle(children);
    return () => {
      document.title = tabTitle(document.querySelector('h1')?.textContent ?? '');
    };
  }, [children]);

  useEffect(() => {
    if (heading.current !== null) {
      moveFocus({ to: heading.current, from: heading.current.closest('[data-panel]') });
    }
  }, []);

  return (
    <h2
      ref={heading}
      className="text-xl font-semibold tracking-tight wrap-anywhere outline-none"
      tabIndex={-1}
    >
      {children}
    </h2>
  );
}

/** For what is pressed and then goes away, taking the focus with it. */
export function focusPageTitle() {
  document.querySelector('h1')?.focus({ preventScroll: true });
}

/** For an answer whose place on the page goes away, unless the user has gone on from there. */
export function focusPageTitleFrom(place: Element | null) {
  const heading = document.querySelector('h1');
  if (heading !== null) {
    moveFocus({ to: heading, from: place });
  }
}

function tabTitle(title: string): string {
  return `${title} · Workspace`;
}
