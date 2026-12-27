import type { Task } from './task';

/** `today` and a due date are days, such as `2026-12-31`, and are compared as they are written. */
export function isOverdue(
  { dueDate, status }: Pick<Task, 'dueDate' | 'status'>,
  today: string,
): boolean {
  const isFinished = status === 'completed' || status === 'cancelled';
  return dueDate !== undefined && !isFinished && dueDate < today;
}

export function dueInWords(dueDate: string, today: string): string {
  const isThisYear = dueDate.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(!isThisYear && { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

/** The day of a moment where the user is. */
export function dayOf(moment: Date): string {
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const day = String(moment.getDate()).padStart(2, '0');
  return `${moment.getFullYear()}-${month}-${day}`;
}
