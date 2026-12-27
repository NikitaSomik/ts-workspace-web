import type { components } from '../api/generated/monolith';

export type TaskStatus = components['schemas']['TaskStatus'];

type TaskResource = components['schemas']['TaskResource'];

/** A move from one status to another, as the monolith names it in the task's links. */
export type Transition = Exclude<keyof TaskResource['links'], 'self'>;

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
  /** What the monolith allows in this status; nothing once the task is finished. */
  transitions: Transition[];
};

export const STATUS_NAMES: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  blocked: 'Blocked',
  in_review: 'In review',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const TRANSITIONS: Transition[] = [
  'start',
  'submit_for_review',
  'complete',
  'request_changes',
  'block',
  'unblock',
  'cancel',
];

export function taskFrom({ id, attributes, relationships, links }: TaskResource): Task {
  return {
    id,
    workspaceId: relationships.workspace.data.id,
    title: attributes.title,
    description: attributes.description ?? undefined,
    status: attributes.status,
    reason: attributes.block_reason ?? attributes.cancellation_reason ?? undefined,
    dueDate: attributes.due_date ?? undefined,
    assigneeId: relationships.assignee.data?.id,
    transitions: TRANSITIONS.filter((transition) => links[transition] !== undefined),
  };
}
