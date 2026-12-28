import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { PanelTitle } from '../ui/page-title';
import { Panel } from '../ui/panel';
import { besideTasks } from './beside-tasks';
import { useMayWorkOnTasks } from '../workspaces/workspaces';
import { createTask } from './task-changes';
import { TaskForm } from './task-form';

/** The link in the page's head that opens the form, and gets the focus back. */
export const NEW_TASK_LINK_ID = 'new-task';

const EMPTY = { title: '', description: undefined, dueDate: undefined };

export function NewTaskPanel({ workspaceId }: { workspaceId: string }) {
  const mayWorkOnTasks = useMayWorkOnTasks(workspaceId);
  // A right taken away while the user types does not take what they typed with it.
  const [wasAllowed, setWasAllowed] = useState(mayWorkOnTasks);
  if (mayWorkOnTasks && !wasAllowed) {
    setWasAllowed(true);
  }
  const navigate = useNavigate();
  const panel = useRef<HTMLElement>(null);

  return (
    <Panel
      ref={panel}
      page={besideTasks(workspaceId)}
      label="New task"
      closeLabel="Close new task"
      openedFrom={NEW_TASK_LINK_ID}
    >
      {wasAllowed ? (
        <>
          <PanelTitle>New task</PanelTitle>
          <TaskForm
            place={{ workspaceId, taskId: undefined }}
            filledWith={EMPTY}
            submitLabel="Create task"
            send={(details) => createTask(workspaceId, details)}
            onSaved={({ id }) => {
              void navigate({
                to: '/workspaces/$workspaceId/tasks/$taskId',
                params: { workspaceId, taskId: id },
                search: (current) => current,
                // The way back leads to the list, not to the form that is done with.
                replace: true,
                resetScroll: false,
                ignoreBlocker: true,
              });
            }}
          />
        </>
      ) : (
        <PanelTitle>You can’t create tasks here</PanelTitle>
      )}
    </Panel>
  );
}
