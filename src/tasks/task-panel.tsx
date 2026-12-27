import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { CloseIcon } from '../ui/icons';
import { NotAnswering } from '../ui/not-answering';
import { focusPageTitle, PanelTitle } from '../ui/page-title';
import { membersQuery } from '../workspaces/members';
import { assigneeInWords } from './assignee';
import { Due } from './due';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task } from './task';
import { rowId } from './task-group';
import { taskQuery } from './task-list';
import styles from './task-panel.module.css';

type TaskPanelProps = { workspaceId: string; taskId: string };

export function TaskPanel({ workspaceId, taskId }: TaskPanelProps) {
  const task = useQuery(taskQuery(taskId));
  const navigate = useNavigate();
  const panel = useRef<HTMLElement>(null);

  // A task that is still loading has no title to focus yet, and Escape closes it all the same.
  useEffect(() => {
    const title = panel.current?.querySelector('h2');
    (title ?? panel.current)?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const closing = new AbortController();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void navigate({
          to: '/workspaces/$workspaceId/tasks',
          params: { workspaceId },
          search: (current) => current,
          resetScroll: false,
        });
      }
    };
    panel.current?.addEventListener('keydown', closeOnEscape, { signal: closing.signal });
    return () => {
      closing.abort();
    };
  }, [navigate, workspaceId]);

  useEffect(
    () => () => {
      returnFocusToRow(taskId);
    },
    [taskId],
  );

  return (
    <section ref={panel} aria-label="Task" tabIndex={-1} data-panel className={styles['panel']}>
      <div className={styles['top']}>
        <Link
          to="/workspaces/$workspaceId/tasks"
          params={{ workspaceId }}
          search={(current) => current}
          resetScroll={false}
          aria-label="Close task"
          className={styles['close']}
        >
          <CloseIcon />
        </Link>
      </div>
      {task.isPending && <output>Loading…</output>}
      {task.isLoadingError && (
        <>
          <PanelTitle>This task didn’t open</PanelTitle>
          <NotAnswering
            onRetry={() => {
              panel.current?.focus({ preventScroll: true });
              void task.refetch();
            }}
          />
        </>
      )}
      {task.data !== undefined && <Content task={task.data} workspaceId={workspaceId} />}
    </section>
  );
}

function Content({ task, workspaceId }: { task: Task | null; workspaceId: string }) {
  const { data: members } = useQuery(membersQuery(workspaceId));
  // A task of another workspace the user is in is not looked at from this one.
  if (task === null || task.workspaceId !== workspaceId) {
    return <PanelTitle>This task isn’t here, or you can’t see it</PanelTitle>;
  }

  return (
    <>
      <div className={styles['status']}>
        <StatusIcon status={task.status} />
        {STATUS_NAMES[task.status]}
      </div>
      <PanelTitle>{task.title}</PanelTitle>
      {task.reason !== undefined && (
        <div className={styles['reason']}>
          <h3>{task.status === 'blocked' ? 'Why it’s blocked' : 'Why it was cancelled'}</h3>
          <p>{task.reason}</p>
        </div>
      )}
      <p className={task.description === undefined ? styles['none'] : undefined}>
        {task.description ?? 'No description'}
      </p>
      <dl className={styles['facts']}>
        <div>
          <dt>Assignee</dt>
          <dd>{assigneeInWords(task.assigneeId, members)}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>
            <Due task={task} />
          </dd>
        </div>
      </dl>
    </>
  );
}

/** The focus that was in the panel is lost with it; one that has moved on is left alone. */
function returnFocusToRow(taskId: string) {
  if (document.activeElement !== document.body) {
    return;
  }
  const row = document.getElementById(rowId(taskId));
  if (row === null) {
    focusPageTitle();
  } else {
    row.focus({ preventScroll: true });
  }
}
