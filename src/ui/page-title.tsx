import { useEffect, useRef } from 'react';
import styles from './page-title.module.css';

/**
 * The heading of a page and the title of its tab. A page that replaces another without a load is
 * not announced by itself, so the heading takes the focus, and the keyboard goes on from there.
 */
export function PageTitle({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${children} · Workspace`;
    heading.current?.focus({ preventScroll: true });
  }, [children]);

  return (
    <h1 ref={heading} className={styles['title']} tabIndex={-1}>
      {children}
    </h1>
  );
}
