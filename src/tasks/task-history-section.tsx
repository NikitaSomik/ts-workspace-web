import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { profileQuery } from '../auth/profile';
import { NotAnswering } from '../ui/not-answering';
import { membersQuery, type Member } from '../workspaces/members';
import { assigneeName, SOMEONE_GONE } from './assignee';
import { useToday } from './due';
import { dayOf, dueInWords } from './due-date';
import type { Task, TaskStatus } from './task';
import { type Deed, type Happening, taskHistoryQuery } from './task-history';

const SOMEONE = 'Someone';
/** Who did it is not known while the members are not either. */
const A_MEMBER = 'A member';

export function TaskHistorySection({ task }: { task: Task }) {
  const headingId = useId();
  const history = useQuery(taskHistoryQuery(task.id));
  const members = useQuery(membersQuery(task.workspaceId));
  const user = useQuery(profileQuery);

  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <h3 id={headingId} className="font-semibold">
        History
      </h3>
      <Lines
        history={history.data}
        isLoading={history.isPending || (history.isSuccess && members.isPending)}
        names={{ userId: user.data?.id, members: members.data }}
      />
      {history.isLoadingError && (
        <div className="grid gap-2">
          <p>History didn’t load.</p>
          <NotAnswering
            isRetrying={history.isFetching}
            onRetry={() => {
              void history.refetch();
            }}
          />
        </div>
      )}
    </section>
  );
}

type Names = { userId: string | undefined; members: Member[] | undefined };

function Lines({
  history,
  isLoading,
  names,
}: {
  history: Happening[] | null | undefined;
  isLoading: boolean;
  names: Names;
}) {
  const today = useToday();
  if (isLoading) {
    // Not a live region: the task's status is the one the panel announces.
    return <p className="text-muted-foreground">Loading history…</p>;
  }
  if (history === undefined || history === null) {
    return null;
  }
  if (history.length === 0) {
    return <p className="text-muted-foreground">No history yet</p>;
  }
  return (
    <ul className="grid gap-2">
      {history.map(({ id, actorId, at, deed }) => (
        <li key={id} className="flex gap-3">
          <span className="flex-1 wrap-anywhere">
            {whoInWords(actorId, names)} {deedInWords(deed, actorId, names, today)}
          </span>{' '}
          <time dateTime={at.toISOString()} className="text-muted-foreground">
            {whenInWords(at, today)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function whoInWords(actorId: string | undefined, { userId, members }: Names): string {
  if (actorId === undefined) {
    return SOMEONE;
  }
  if (actorId === userId) {
    return 'You';
  }
  if (members === undefined) {
    return A_MEMBER;
  }
  return assigneeName(actorId, members) ?? SOMEONE_GONE;
}

function assigneeInWords(assigneeId: string, names: Names): string {
  if (assigneeId === names.userId) {
    return 'you';
  }
  if (names.members === undefined) {
    return 'a member';
  }
  return assigneeName(assigneeId, names.members) ?? SOMEONE_GONE;
}

function deedInWords(deed: Deed, actorId: string | undefined, names: Names, today: string): string {
  switch (deed.kind) {
    case 'created':
      return 'created the task';
    case 'moved':
      return movedInWords(deed.from, deed.to);
    case 'retitled':
      return `changed the title to “${deed.title}”`;
    case 'described':
      return 'changed the description';
    case 'undescribed':
      return 'removed the description';
    case 'due':
      return deed.dueDate === undefined
        ? 'removed the due date'
        : `set the due date to ${dueInWords(deed.dueDate, today)}`;
    case 'assigned':
      if (deed.assigneeId === actorId) {
        return 'took the task';
      }
      return `assigned it to ${assigneeInWords(deed.assigneeId, names)}`;
    case 'unassigned':
      return 'unassigned it';
  }
}

function movedInWords(from: TaskStatus, to: TaskStatus): string {
  switch (to) {
    case 'in_progress':
      if (from === 'blocked') {
        return 'unblocked the task';
      }
      if (from === 'in_review') {
        return 'requested changes';
      }
      return 'started the task';
    case 'in_review':
      return 'submitted it for review';
    case 'completed':
      return 'completed the task';
    case 'blocked':
      return 'blocked the task';
    case 'cancelled':
      return 'cancelled the task';
    case 'todo':
      // No transition leads back to it today; the switch must still name it.
      return 'moved it back to To do';
  }
}

/** Today by the time, this year by the day, and earlier with the year. */
export function whenInWords(at: Date, today: string): string {
  if (dayOf(at) === today) {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(at);
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(dayOf(at).slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }),
  }).format(at);
}
