import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { moveFocus } from '../ui/focus';
import { Message } from '../ui/message';
import { NotAnswering } from '../ui/not-answering';
import { Select } from '../ui/select';
import { UNAVAILABLE } from '../ui/words';
import { membersQuery, type Member } from '../workspaces/members';
import { assigneeInWords } from './assignee';
import type { Task } from './task';
import { assignTask, unassignTask, type AssigneeOutcome } from './task-changes';
import { useTaskChange } from './use-task-change';
import { refusalInWords } from './words';

type AssigneeFieldProps = { task: Task; mayWorkOnTasks: boolean };

const NO_ONE = 'none';

/** Who has the task: a choice while it can change, words otherwise. */
export function AssigneeField({ task, mayWorkOnTasks }: AssigneeFieldProps) {
  const members = useQuery(membersQuery(task.workspaceId));
  const value = useRef<HTMLElement>(null);
  const assigning = useTaskChange(
    { workspaceId: task.workspaceId, taskId: task.id },
    (chosen: string) => (chosen === NO_ONE ? unassignTask(task.id) : assignTask(task.id, chosen)),
  );
  const refusal = refusalOf(assigning.isError, assigning.data);
  // A finished task keeps its assignee, and it is the one with nowhere to go.
  const canChange = mayWorkOnTasks && task.transitions.length > 0;

  return (
    <div>
      <dt className="mb-2 font-semibold">Assignee</dt>
      <dd ref={value} tabIndex={-1} className="flex flex-col gap-2 wrap-anywhere outline-none">
        {canChange && members.data !== undefined ? (
          <Select
            label="Assignee"
            options={optionsOf(task.assigneeId, members.data)}
            value={assigning.isPending ? assigning.variables : (task.assigneeId ?? NO_ONE)}
            onChange={(chosen) => {
              assigning.mutate(chosen, {
                onSuccess: ({ kind }) => {
                  // The choice goes away with the right to it, and the focus must not.
                  const isTakenAway = kind === 'changed-meanwhile' || kind === 'not-allowed';
                  if (isTakenAway && value.current !== null) {
                    moveFocus({ to: value.current, from: value.current });
                  }
                },
              });
            }}
          />
        ) : (
          assigneeInWords(task.assigneeId, members.data)
        )}
        {canChange && members.isLoadingError && (
          <NotAnswering
            onRetry={() => {
              value.current?.focus({ preventScroll: true });
              void members.refetch();
            }}
          />
        )}
        {assigning.isPending && <output>Saving…</output>}
        {refusal !== undefined && <Message>{refusal}</Message>}
      </dd>
    </div>
  );
}

function optionsOf(assigneeId: string | undefined, members: Member[]) {
  const options = [{ value: NO_ONE, label: assigneeInWords(undefined, members) }];
  for (const { userId, name, canWorkOnTasks } of members) {
    if (canWorkOnTasks && name !== undefined) {
      options.push({ value: userId, label: name });
    }
  }
  if (assigneeId !== undefined && !options.some(({ value }) => value === assigneeId)) {
    options.push({ value: assigneeId, label: assigneeInWords(assigneeId, members) });
  }
  return options;
}

function refusalOf(hasFailed: boolean, outcome: AssigneeOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'cannot-work':
      return 'They can no longer work on tasks here. Choose someone else.';
    case 'changed-meanwhile':
    case 'not-allowed':
      return refusalInWords(outcome.kind);
    case 'changed':
    case 'not-here':
    case undefined:
      return undefined;
  }
}
