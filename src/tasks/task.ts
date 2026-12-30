import type { components } from '../api/generated/monolith';

export type TaskStatus = components['schemas']['TaskStatus'];

type TaskResource = components['schemas']['TaskResource'];

/** A move from one status to another, as the monolith names it in the task's links. */
export type Transition = Exclude<keyof TaskResource['links'], 'self'>;

/** What was said in a meeting and led to a task: the words themselves are in the transcript. */
export type TaskOrigin = { meetingId: string; userId: string; saidAt: Date };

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
  /** Missing for a task written by hand. */
  origin: TaskOrigin | undefined;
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
    origin: originFrom(attributes.origin),
    transitions: TRANSITIONS.filter((transition) => links[transition] !== undefined),
  };
}

function originFrom(origin: TaskResource['attributes']['origin']): TaskOrigin | undefined {
  if (origin === null) {
    return undefined;
  }
  return {
    meetingId: origin.meeting_id,
    userId: String(origin.user_id),
    saidAt: new Date(origin.said_at),
  };
}
