import { useQuery } from '@tanstack/react-query';
import type { LinkOptions } from '@tanstack/react-router';
import { cn } from 'cn';
import { useRef, useState } from 'react';
import { badgeVariants } from '#components/ui/badge';
import { OriginSection } from '../meetings/origin-section';
import { moveFocus } from '../ui/focus';
import { NotAnswering } from '../ui/not-answering';
import { PanelTitle } from '../ui/page-title';
import { Panel } from '../ui/panel';
import { useMayDeleteTasks, useMayWorkOnTasks } from '../workspaces/workspaces';
import { AssigneeField } from './assignee-field';
import { Due } from './due';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task } from './task';
import { TaskActions } from './task-actions';
import { editTask } from './task-changes';
import { TaskForm } from './task-form';
import { TaskHistorySection } from './task-history-section';
import { rowId } from './task-group';
import { taskQuery } from './task-list';

type TaskPanelProps = {
  workspaceId: string;
  taskId: string;
  /** The page beside the task, which the panel closes to. */
  page: LinkOptions;
  /** The id of the place on that page that holds the link to the task. */
  openedFromPlace?: string | undefined;
};

export function TaskPanel({ workspaceId, taskId, page, openedFromPlace }: TaskPanelProps) {
  const task = useQuery(taskQuery(taskId));
  const panel = useRef<HTMLElement>(null);

  return (
    <Panel
      ref={panel}
      page={page}
      label="Task"
      closeLabel="Close task"
      openedFrom={rowId(taskId)}
      openedFromPlace={openedFromPlace}
    >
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
      {task.data !== undefined && (
        <Content task={task.data} workspaceId={workspaceId} page={page} />
      )}
    </Panel>
  );
}

type ContentProps = Pick<TaskPanelProps, 'workspaceId' | 'page'> & { task: Task | null };

function Content({ task, workspaceId, page }: ContentProps) {
  const [isEditing, setIsEditing] = useState(false);
  // A task of another workspace the user is in is not looked at from this one.
  if (task === null || task.workspaceId !== workspaceId) {
    // The key makes it a heading of its own, which takes the focus, after "Edit task" too.
    return <PanelTitle key="not-here">This task isn’t here, or you can’t see it</PanelTitle>;
  }
  if (!isEditing) {
    return (
      <Facts
        task={task}
        page={page}
        onEdit={() => {
          setIsEditing(true);
        }}
      />
    );
  }

  const finish = () => {
    setIsEditing(false);
  };
  return (
    <>
      <PanelTitle>Edit task</PanelTitle>
      <TaskForm
        place={{ workspaceId, taskId: task.id }}
        filledWith={task}
        submitLabel="Save"
        send={(details) => editTask(task.id, details)}
        onSaved={finish}
        onGivenUp={finish}
      />
    </>
  );
}

type FactsProps = { task: Task; page: LinkOptions; onEdit: () => void };

function Facts({ task, page, onEdit }: FactsProps) {
  const mayWorkOnTasks = useMayWorkOnTasks(task.workspaceId);
  const mayDeleteTasks = useMayDeleteTasks(task.workspaceId);
  const status = useRef<HTMLOutputElement>(null);

  return (
    <>
      <output
        ref={status}
        tabIndex={-1}
        className={cn(
          badgeVariants({ variant: 'outline' }),
          'h-7 gap-1.5 px-2.5 outline-none [&>svg]:size-4!',
        )}
      >
        <StatusIcon status={task.status} />
        {STATUS_NAMES[task.status]}
      </output>
      <PanelTitle>{task.title}</PanelTitle>
      <TaskActions
        task={task}
        page={page}
        mayWorkOnTasks={mayWorkOnTasks}
        mayDeleteTasks={mayDeleteTasks}
        onEdit={onEdit}
        onMoved={(pressed) => {
          if (status.current !== null) {
            moveFocus({ to: status.current, from: pressed });
          }
        }}
      />
      {task.reason !== undefined && (
        <div className="rounded-2xl bg-muted px-4 py-3">
          <h3 className="font-semibold">
            {task.status === 'blocked' ? 'Why it’s blocked' : 'Why it was cancelled'}
          </h3>
          <p className="wrap-anywhere whitespace-pre-wrap">{task.reason}</p>
        </div>
      )}
      <p
        className={cn(
          'wrap-anywhere whitespace-pre-wrap',
          task.description === undefined && 'text-muted-foreground',
        )}
      >
        {task.description ?? 'No description'}
      </p>
      <dl className="grid gap-3">
        <AssigneeField task={task} mayWorkOnTasks={mayWorkOnTasks} />
        <div>
          <dt className="font-semibold">Due</dt>
          <dd>
            <Due task={task} />
          </dd>
        </div>
      </dl>
      {task.origin !== undefined && (
        <OriginSection workspaceId={task.workspaceId} origin={task.origin} />
      )}
      <TaskHistorySection task={task} />
    </>
  );
}
