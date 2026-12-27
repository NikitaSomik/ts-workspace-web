import type { ReactNode } from 'react';
import styles from './message.module.css';

/** Says what happened and what can be done, in the place it concerns. */
export function Message({ children }: { children: ReactNode }) {
  return (
    <div className={styles['message']} role="alert">
      {children}
    </div>
  );
}
