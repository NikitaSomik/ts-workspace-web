import { queryOptions } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';
import type { components } from '../api/generated/monolith';
import type { TaskStatus } from './task';
import { taskQuery } from './task-list';

type Entry = components['schemas']['TaskAuditLogEntrySchema'];

/** The fields of a task as its audit log names them; the contract must fit this, or it fails to type. */
type Fields = {
  title: string;
  description: string | null;
  status: TaskStatus;
  cancellation_reason: string | null;
  block_reason: string | null;
  due_date: string | null;
  assignee_id: number | null;
};
type Change = {
  [Field in keyof Fields]: { old: Pick<Fields, Field>; new: Pick<Fields, Field> };
}[keyof Fields];

/** What was done to a task, named as an action rather than as the field that changed. */
export type Deed =
  | { kind: 'created' }
  | { kind: 'moved'; from: TaskStatus; to: TaskStatus }
  | { kind: 'retitled'; title: string }
  | { kind: 'described' }
  | { kind: 'undescribed' }
  | { kind: 'due'; dueDate: string | undefined }
  | { kind: 'assigned'; assigneeId: string }
  | { kind: 'unassigned' };

export type Happening = {
  id: string;
  /** Missing for what no user did. */
  actorId: string | undefined;
  at: Date;
  deed: Deed;
};

/** Not under the task's own key: what cancels a request for the task leaves this one alone. */
export const taskHistoryKey = (taskId: string) => ['task-history', taskId] as const;

/** The task's history, the latest first; null when the task is not there for the user. */
export const taskHistoryQuery = (taskId: string) =>
  queryOptions({
    queryKey: taskHistoryKey(taskId),
    queryFn: async ({ signal, client }): Promise<Happening[] | null> => {
      const answer = await monolith.GET('/api/v1/tasks/{id}/audit-logs', {
        params: { path: { id: taskId } },
        signal,
      });
      if (answer.response.status === 404) {
        // An answer for the task still on its way must not bring it back.
        await client.cancelQueries({ queryKey: taskQuery(taskId).queryKey, exact: true });
        client.setQueryData(taskQuery(taskId).queryKey, null);
        return null;
      }
      return documentOf(answer)
        .data.flatMap((entry) => happeningsOf(entry))
        .toReversed();
    },
  });

function happeningsOf({ id, attributes, relationships }: Entry): Happening[] {
  const deed = deedOf(attributes);
  if (deed === undefined) {
    return [];
  }
  return [
    {
      id,
      actorId: relationships.user.data?.id,
      at: new Date(attributes.created_at),
      deed,
    },
  ];
}

/** A reason is shown in the task itself, and a deletion leaves no task to show it on. */
function deedOf({ action, attribute_changes }: Entry['attributes']): Deed | undefined {
  const changes: Change | null = attribute_changes;
  if (action === 'created') {
    return { kind: 'created' };
  }
  if (changes === null) {
    return undefined;
  }
  const { old: before, new: after } = changes;
  if ('status' in before && 'status' in after) {
    return { kind: 'moved', from: before.status, to: after.status };
  }
  if ('title' in after) {
    return { kind: 'retitled', title: after.title };
  }
  if ('description' in after) {
    return after.description === null ? { kind: 'undescribed' } : { kind: 'described' };
  }
  if ('due_date' in after) {
    return { kind: 'due', dueDate: after.due_date ?? undefined };
  }
  if ('assignee_id' in after) {
    return after.assignee_id === null
      ? { kind: 'unassigned' }
      : { kind: 'assigned', assigneeId: String(after.assignee_id) };
  }
  return undefined;
}
