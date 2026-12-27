import { cn } from 'cn';
import type { ReactNode } from 'react';
import type { TaskStatus } from './task';

const ring = <circle cx="8" cy="8" r="6" />;

const SHAPES: Record<TaskStatus, ReactNode> = {
  todo: ring,
  in_progress: (
    <>
      {ring}
      <path d="M8 4.5a3.5 3.5 0 0 1 0 7z" className="fill-current stroke-none" />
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
      <circle cx="8" cy="8" r="2.2" className="fill-current stroke-none" />
    </>
  ),
  completed: (
    <>
      <circle cx="8" cy="8" r="6.8" className="fill-current stroke-none" />
      <path d="M5 8.2l2.1 2.1L11 6.2" className="stroke-card" />
    </>
  ),
  cancelled: (
    <>
      {ring}
      <path d="M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" />
    </>
  ),
};

const COLOURS: Record<TaskStatus, string> = {
  todo: 'text-status-todo',
  in_progress: 'text-status-in-progress',
  blocked: 'text-status-blocked',
  in_review: 'text-status-in-review',
  completed: 'text-status-completed',
  cancelled: 'text-status-todo',
};

/** The status in a shape and a colour; its name always stands beside it in words. */
export function StatusIcon({ status }: { status: TaskStatus }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={cn('flex-none fill-none stroke-current [stroke-width:1.75]', COLOURS[status])}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[status]}
    </svg>
  );
}
