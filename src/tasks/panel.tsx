import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, type ReactNode, type RefObject } from 'react';
import { CloseIcon } from '../ui/icons';
import { focusPageTitle } from '../ui/page-title';
import styles from './panel.module.css';

type PanelProps = {
  workspaceId: string;
  label: string;
  closeLabel: string;
  /** The id of what leads here in the list; the focus returns to it. */
  openedFrom: string;
  ref: RefObject<HTMLElement | null>;
  children: ReactNode;
};

/** What opens beside the list of tasks, and closes to it. */
export function Panel({
  workspaceId,
  label,
  closeLabel,
  openedFrom,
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
        void navigate({
          to: '/workspaces/$workspaceId/tasks',
          params: { workspaceId },
          search: (current) => current,
          resetScroll: false,
        });
      }
    };
    panel.current?.addEventListener('keydown', closeOnEscape, { signal: closing.signal });
    return () => {
      closing.abort();
    };
  }, [navigate, panel, workspaceId]);

  useEffect(
    () => () => {
      returnFocusTo(openedFrom);
    },
    [openedFrom],
  );

  return (
    <section ref={panel} aria-label={label} tabIndex={-1} data-panel className={styles['panel']}>
      <div className={styles['top']}>
        <Link
          to="/workspaces/$workspaceId/tasks"
          params={{ workspaceId }}
          search={(current) => current}
          resetScroll={false}
          aria-label={closeLabel}
          className={styles['close']}
        >
          <CloseIcon />
        </Link>
      </div>
      {children}
    </section>
  );
}

/** The focus that was in the panel is lost with it; one that has moved on is left alone. */
function returnFocusTo(openedFrom: string) {
  if (document.activeElement !== document.body) {
    return;
  }
  const opener = document.getElementById(openedFrom);
  if (opener === null) {
    focusPageTitle();
  } else {
    opener.focus({ preventScroll: true });
  }
}
