import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { moveFocus } from '../ui/focus';
import { NotAnswering } from '../ui/not-answering';
import { PanelTitle } from '../ui/page-title';
import { useMayWorkOnTasks } from '../workspaces/workspaces';
import { AssigneeField } from './assignee-field';
import { Due } from './due';
import { Panel } from './panel';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task } from './task';
import { TaskActions } from './task-actions';
import { editTask } from './task-changes';
import { TaskForm } from './task-form';
import { rowId } from './task-group';
import { taskQuery } from './task-list';
import styles from './task-panel.module.css';

type TaskPanelProps = { workspaceId: string; taskId: string };

export function TaskPanel({ workspaceId, taskId }: TaskPanelProps) {
  const task = useQuery(taskQuery(taskId));
  const panel = useRef<HTMLElement>(null);

  return (
    <Panel
      ref={panel}
      workspaceId={workspaceId}
      label="Task"
      closeLabel="Close task"
      openedFrom={rowId(taskId)}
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
      {task.data !== undefined && <Content task={task.data} workspaceId={workspaceId} />}
    </Panel>
  );
}

function Content({ task, workspaceId }: { task: Task | null; workspaceId: string }) {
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

function Facts({ task, onEdit }: { task: Task; onEdit: () => void }) {
  const mayWorkOnTasks = useMayWorkOnTasks(task.workspaceId);
  const status = useRef<HTMLOutputElement>(null);

  return (
    <>
      <output ref={status} tabIndex={-1} className={styles['status']}>
        <StatusIcon status={task.status} />
        {STATUS_NAMES[task.status]}
      </output>
      <PanelTitle>{task.title}</PanelTitle>
      <TaskActions
        task={task}
        mayWorkOnTasks={mayWorkOnTasks}
        onEdit={onEdit}
        onMoved={(pressed) => {
          if (status.current !== null) {
            moveFocus({ to: status.current, from: pressed });
          }
        }}
      />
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
        <AssigneeField task={task} mayWorkOnTasks={mayWorkOnTasks} />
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
