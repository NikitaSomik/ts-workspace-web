import { useSyncExternalStore } from 'react';
import { dayOf, dueInWords, isOverdue } from './due-date';
import type { Task } from './task';

export function Due({ task }: { task: Task }) {
  const today = useSyncExternalStore(onReturnToTab, readToday);
  if (task.dueDate === undefined) {
    return 'No date';
  }
  if (isOverdue(task, today)) {
    return (
      <span className="font-semibold text-destructive">
        Overdue, {dueInWords(task.dueDate, today)}
      </span>
    );
  }
  return dueInWords(task.dueDate, today);
}

const readToday = () => dayOf(new Date());

/** A tab left open overnight learns the new day when the user comes back to it. */
function onReturnToTab(learnToday: () => void) {
  document.addEventListener('visibilitychange', learnToday);
  return () => {
    document.removeEventListener('visibilitychange', learnToday);
  };
}
