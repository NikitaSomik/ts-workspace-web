import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../ui/button';
import { moveFocus } from '../ui/focus';
import { NotAnswering } from '../ui/not-answering';
import { focusPageTitle } from '../ui/page-title';
import type { Member } from '../workspaces/members';
import { assigneeInWords } from './assignee';
import { Due } from './due';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task, type TaskStatus } from './task';
import styles from './task-group.module.css';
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
    if (heading.current === null) {
      focusPageTitle();
    } else {
      moveFocus({ to: heading.current, from: null });
    }
  }, [isAnsweredAgain]);

  if ((group.isPending && !isAskedAgain) || group.data?.total === 0) {
    return null;
  }

  return (
    <section aria-labelledby={headingId}>
      <div className={styles['head']}>
        <StatusIcon status={status} />
        <h2 ref={heading} id={headingId} tabIndex={-1}>
          {STATUS_NAMES[status]}
        </h2>
        {group.data !== undefined && <span>{group.data.total}</span>}
      </div>
      {group.data === undefined ? (
        <div className={styles['failure']}>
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
      <ul ref={list} className={styles['rows']}>
        {tasks.map((task) => (
          <Row key={task.id} task={task} members={members} />
        ))}
      </ul>
      {group.isFetchNextPageError && (
        <div className={styles['failure']}>
          <NotAnswering onRetry={() => void showMore()} />
        </div>
      )}
      {group.hasNextPage && !group.isFetchNextPageError && (
        <div className={styles['more']}>
          <Button disabled={group.isFetchingNextPage} onClick={() => void showMore()}>
            {group.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </Button>
        </div>
      )}
    </>
  );
}

function Row({ task, members }: { task: Task; members: Member[] | undefined }) {
  return (
    <li className={styles['row']}>
      <StatusIcon status={task.status} />
      <Link
        id={rowId(task.id)}
        to="/workspaces/$workspaceId/tasks/$taskId"
        params={{ workspaceId: task.workspaceId, taskId: task.id }}
        search={(current) => current}
        resetScroll={false}
      >
        {task.title}
      </Link>
      <span className={styles['assignee']}>{assigneeInWords(task.assigneeId, members)}</span>
      <span className={styles['due']}>
        <Due task={task} />
      </span>
    </li>
  );
}

/** Where the focus returns when the task is closed. */
export const rowId = (taskId: string) => `task-${taskId}`;
