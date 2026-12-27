import type { ReactNode } from 'react';
import styles from './page-state.module.css';

/** What a page shows in place of its content: nothing yet, nothing here, or a failure. */
export function PageState({ children }: { children: ReactNode }) {
  return <div className={styles['state']}>{children}</div>;
}

/** The same where there is no page around it, so it is the page's main content itself. */
export function WholePageState({ children }: { children: ReactNode }) {
  return <main className={styles['state']}>{children}</main>;
}
