import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { Badge } from '#components/ui/badge';
import { Button } from '#components/ui/button';
import { Card } from '#components/ui/card';
import { moveFocus } from '../ui/focus';
import { NotAnswering } from '../ui/not-answering';
import { PersonAvatar } from '../ui/person-avatar';
import type { Member } from '../workspaces/members';
import { assigneeInWords, assigneeName } from './assignee';
import { Due } from './due';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task, type TaskStatus } from './task';
import type { TaskGroupContent } from './task-list';

type TaskGroupProps = {
  status: TaskStatus;
  group: UseInfiniteQueryResult<TaskGroupContent>;
  members: Member[] | undefined;
};

/** The tasks of one status; nothing until they are loaded, and nothing when there are none. */
export function TaskGroup({ status, group, members }: TaskGroupProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [isAskedAgain, setIsAskedAgain] = useState(false);

  // "Try again" goes away with the failure, and the keyboard goes on from what came instead.
  const isAnsweredAgain = isAskedAgain && group.data !== undefined;
  useEffect(() => {
    if (!isAnsweredAgain) {
      return;
    }
    const next = heading.current ?? document.querySelector('h1');
    if (next !== null) {
      moveFocus({ to: next, from: null });
    }
  }, [isAnsweredAgain]);

  if ((group.isPending && !isAskedAgain) || group.data?.total === 0) {
    return null;
  }

  return (
    <section aria-labelledby={headingId}>
      <Card className="gap-0 py-0">
        <div className="flex items-center gap-2 px-4 py-3">
          <StatusIcon status={status} />
          <h2 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
            {STATUS_NAMES[status]}
          </h2>
          {group.data !== undefined && <Badge variant="secondary">{group.data.total}</Badge>}
        </div>
        {group.data === undefined ? (
          <div className="border-t p-3">
            <NotAnswering
              isRetrying={group.isPending}
              onRetry={() => {
                setIsAskedAgain(true);
                void group.refetch();
              }}
            />
          </div>
        ) : (
          <Rows group={group} tasks={group.data.tasks} members={members} />
        )}
      </Card>
    </section>
  );
}

type RowsProps = Pick<TaskGroupProps, 'group' | 'members'> & { tasks: Task[] };

function Rows({ group, tasks, members }: RowsProps) {
  const list = useRef<HTMLUListElement>(null);
  const pressed = useRef<{ button: Element | null; shown: number }>(undefined);

  // The button moves down or goes away, so the keyboard goes on from the first task it added.
  useEffect(() => {
    if (pressed.current === undefined || tasks.length <= pressed.current.shown) {
      return;
    }
    const { button, shown } = pressed.current;
    pressed.current = undefined;
    const added = list.current?.querySelectorAll('a')[shown];
    if (added !== undefined) {
      moveFocus({ to: added, from: button });
    }
  }, [tasks.length]);

  const showMore = async () => {
    pressed.current = { button: document.activeElement, shown: tasks.length };
    const { isFetchNextPageError } = await group.fetchNextPage();
    if (isFetchNextPageError) {
      pressed.current = undefined;
    }
  };

  return (
    <>
      <ul ref={list}>
        {tasks.map((task) => (
          <Row key={task.id} task={task} members={members} />
        ))}
      </ul>
      {group.isFetchNextPageError && (
        <div className="border-t p-3">
          <NotAnswering onRetry={() => void showMore()} />
        </div>
      )}
      {group.hasNextPage && !group.isFetchNextPageError && (
        <div className="border-t px-4 py-3">
          <Button
            variant="outline"
            disabled={group.isFetchingNextPage}
            onClick={() => void showMore()}
          >
            {group.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      )}
    </>
  );
}

function Row({ task, members }: { task: Task; members: Member[] | undefined }) {
  return (
    <li className="relative grid min-h-12 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 border-t px-4 py-1.5 hover:bg-muted/50 has-aria-[current]:bg-accent @[40rem]:grid-cols-[1rem_minmax(0,1fr)_10.5rem_9.5rem]">
      <StatusIcon status={task.status} />
      <Link
        id={rowId(task.id)}
        to="/workspaces/$workspaceId/tasks/$taskId"
        params={{ workspaceId: task.workspaceId, taskId: task.id }}
        search={(current) => current}
        resetScroll={false}
        // The whole row is pressed, while the link is named only by the task's title.
        className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring aria-[current]:font-semibold @max-[40rem]:line-clamp-2 @max-[40rem]:wrap-anywhere @[40rem]:truncate"
      >
        {task.title}
      </Link>
      <Assignee assigneeId={task.assigneeId} members={members} />
      <span className="truncate text-right text-muted-foreground">
        <Due task={task} />
      </span>
    </li>
  );
}

type AssigneeProps = { assigneeId: string | undefined; members: Member[] | undefined };

function Assignee({ assigneeId, members }: AssigneeProps) {
  return (
    <span className="pointer-events-none flex min-w-0 items-center gap-2 text-muted-foreground @max-[40rem]:hidden">
      {assigneeId === undefined ? (
        <span className="size-6 flex-none rounded-full border border-dashed border-control" />
      ) : (
        <PersonAvatar name={assigneeName(assigneeId, members)} />
      )}
      <span className="truncate">{assigneeInWords(assigneeId, members)}</span>
    </span>
  );
}

/** Where the focus returns when the task is closed. */
export const rowId = (taskId: string) => `task-${taskId}`;
