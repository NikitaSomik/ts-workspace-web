import { Link, useNavigate, type LinkOptions } from '@tanstack/react-router';
import { XIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { buttonVariants } from '#components/ui/button';
import { focusPageTitle } from './page-title';

type PanelProps = {
  /** The page beside the panel, which it closes to. */
  page: LinkOptions;
  label: string;
  closeLabel: string;
  /** The id of what leads here on the page, if anything does; the focus returns to it. */
  openedFrom: string | undefined;
  /** The id of the place that held it: takes the focus when what led here is gone. */
  openedFromPlace?: string | undefined;
  ref: RefObject<HTMLElement | null>;
  children: ReactNode;
};

/** What opens beside a page, and closes to it. */
export function Panel({
  page,
  label,
  closeLabel,
  openedFrom,
  openedFromPlace,
  ref: panel,
  children,
}: PanelProps) {
  const navigate = useNavigate();

  // What is still loading has no title to focus yet, and Escape closes it all the same.
  useEffect(() => {
    if (panel.current?.contains(document.activeElement) === false) {
      const title = panel.current.querySelector('h2');
      (title ?? panel.current).focus({ preventScroll: true });
    }
  }, [panel]);

  useEffect(() => {
    const closing = new AbortController();
    const closeOnEscape = (event: KeyboardEvent) => {
      // Escape also ends the composing of a character, and says nothing about the panel then.
      if (event.key === 'Escape' && !event.isComposing) {
        // The question about unsaved words may open before the key gets to the document, and
        // would take it for its own and close.
        event.stopPropagation();
        void navigate({ ...page, resetScroll: false });
      }
    };
    panel.current?.addEventListener('keydown', closeOnEscape, { signal: closing.signal });
    return () => {
      closing.abort();
    };
  }, [navigate, page, panel]);

  // Where the focus returns to may change while the panel is open, and only its end moves it there.
  const wayBack = useRef({ openedFrom, openedFromPlace });
  useEffect(() => {
    wayBack.current = { openedFrom, openedFromPlace };
  }, [openedFrom, openedFromPlace]);
  useEffect(
    () => () => {
      returnFocusTo(wayBack.current.openedFrom, wayBack.current.openedFromPlace);
    },
    [],
  );

  return (
    <section
      ref={panel}
      aria-label={label}
      tabIndex={-1}
      data-panel
      className="flex flex-col gap-4 overflow-auto border-l bg-card px-6 pt-3 pb-6 outline-none max-beside:fixed max-beside:inset-y-0 max-beside:right-0 max-beside:z-20 max-beside:w-95 max-beside:overscroll-contain max-beside:shadow-xl max-md:w-full max-md:border-0 beside:sticky beside:top-0 beside:h-screen beside:self-start"
    >
      <div className="flex justify-end">
        <Link
          {...page}
          resetScroll={false}
          aria-label={closeLabel}
          className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        >
          <XIcon />
        </Link>
      </div>
      {children}
    </section>
  );
}

/** The focus that was in the panel is lost with it; one that has moved on is left alone. */
function returnFocusTo(openedFrom: string | undefined, place: string | undefined) {
  if (document.activeElement !== document.body) {
    return;
  }
  const opener = elementOf(openedFrom) ?? elementOf(place);
  if (opener === null) {
    focusPageTitle();
  } else {
    opener.focus({ preventScroll: true });
  }
}

const elementOf = (id: string | undefined) =>
  id === undefined ? null : document.getElementById(id);
