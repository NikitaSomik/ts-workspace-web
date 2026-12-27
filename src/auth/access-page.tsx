import type { ReactNode } from 'react';
import { PageTitle } from '../ui/page-title';
import styles from './access-page.module.css';

/** The frame of the pages that need no session: sign-in, registration, a new password. */
export function AccessPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles['page']}>
      <div className={styles['brand']}>Workspace</div>
      <div className={styles['content']}>
        <PageTitle key={title}>{title}</PageTitle>
        {children}
      </div>
    </main>
  );
}
