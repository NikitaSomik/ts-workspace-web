import type { ReactNode } from 'react';
import styles from './message.module.css';

/** Says what went wrong and what can be done, in the place it concerns. */
export function Message({ children }: { children: ReactNode }) {
  return (
    <div className={styles['message']} role="alert">
      {children}
    </div>
  );
}

/** Says what has just been done, when the page itself does not show it. */
export function Notice({ children }: { children: ReactNode }) {
  return <output className={styles['message']}>{children}</output>;
}
