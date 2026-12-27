import type { ReactNode } from 'react';
import styles from './status-icon.module.css';
import type { TaskStatus } from './task';

const ring = <circle cx="8" cy="8" r="6" />;

const SHAPES: Record<TaskStatus, ReactNode> = {
  todo: ring,
  in_progress: (
    <>
      {ring}
      <path d="M8 4.5a3.5 3.5 0 0 1 0 7z" className={styles['filled']} />
    </>
  ),
  blocked: (
    <>
      {ring}
      <path d="M4.8 8h6.4" />
    </>
  ),
  in_review: (
    <>
      {ring}
      <circle cx="8" cy="8" r="2.2" className={styles['filled']} />
    </>
  ),
  completed: (
    <>
      <circle cx="8" cy="8" r="6.8" className={styles['filled']} />
      <path d="M5 8.2l2.1 2.1L11 6.2" className={styles['onFilled']} />
    </>
  ),
  cancelled: (
    <>
      {ring}
      <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" />
    </>
  ),
};

/** The status in a shape and a colour; its name always stands beside it in words. */
export function StatusIcon({ status }: { status: TaskStatus }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={styles['icon']}
      data-status={status}
    >
      {SHAPES[status]}
    </svg>
  );
}
