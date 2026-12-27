import type { components } from '../api/generated/monolith';

export type TaskStatus = components['schemas']['TaskStatus'];

export type Task = {
  id: string;
  workspaceId: string;
  title: string;
  description: string | undefined;
  status: TaskStatus;
  /** Why the task is blocked, or why it was cancelled. */
  reason: string | undefined;
  /** A day, as `2026-12-31`. */
  dueDate: string | undefined;
  assigneeId: string | undefined;
};

export const STATUS_NAMES: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  blocked: 'Blocked',
  in_review: 'In review',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function taskFrom({
  id,
  attributes,
  relationships,
}: components['schemas']['TaskResource']): Task {
  return {
    id,
    workspaceId: relationships.workspace.data.id,
    title: attributes.title,
    description: attributes.description ?? undefined,
    status: attributes.status,
    reason: attributes.block_reason ?? attributes.cancellation_reason ?? undefined,
    dueDate: attributes.due_date ?? undefined,
    assigneeId: relationships.assignee.data?.id,
  };
}
