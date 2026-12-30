import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import type { components } from '../api/generated/monolith';
import { refusedFields, type ErrorDocument } from '../api/refusals';
import { taskFrom, type Task, type TaskOrigin, type Transition } from './task';

export type TaskDetails = {
  title: string;
  description: string | undefined;
  dueDate: string | undefined;
};

export type Refusal =
  /** Someone else has moved or finished the task meanwhile. */
  | { kind: 'changed-meanwhile' }
  /** The user may no longer work on tasks here. */
  | { kind: 'not-allowed' }
  | { kind: 'not-here' };

type Changed = { kind: 'changed'; task: Task };
export type ChangeOutcome = Changed | Refusal;
export type DetailsOutcome =
  ChangeOutcome | { kind: 'invalid'; reasons: Partial<Record<keyof TaskDetails, string>> };
export type AssigneeOutcome = ChangeOutcome | { kind: 'cannot-work' };
export type TransitionOutcome = ChangeOutcome | { kind: 'invalid'; reasons: { reason?: string } };

export async function createTask(
  workspaceId: string,
  details: TaskDetails,
): Promise<DetailsOutcome> {
  return sendNewTask(workspaceId, { ...bodyOf(details), origin: null });
}

/** A task that keeps which words in a meeting it was created from. */
export async function createTaskFromWords(
  workspaceId: string,
  details: TaskDetails,
  { meetingId, userId, saidAt }: TaskOrigin,
): Promise<DetailsOutcome> {
  return sendNewTask(workspaceId, {
    ...bodyOf(details),
    origin: { meeting_id: meetingId, user_id: Number(userId), said_at: saidAt.toISOString() },
  });
}

async function sendNewTask(
  workspaceId: string,
  body: components['schemas']['CreateTaskDTO'],
): Promise<DetailsOutcome> {
  const answer = await monolith.POST('/api/v1/workspaces/{id}/tasks', {
    params: { path: { id: workspaceId } },
    body,
  });
  return detailsOutcomeOf(answer);
}

export async function editTask(taskId: string, details: TaskDetails): Promise<DetailsOutcome> {
  const answer = await monolith.PUT('/api/v1/tasks/{id}', {
    params: { path: { id: taskId } },
    body: bodyOf(details),
  });
  return detailsOutcomeOf(answer);
}

function bodyOf({ title, description, dueDate }: TaskDetails) {
  return { title, description: description ?? null, due_date: dueDate ?? null };
}

function detailsOutcomeOf(answer: TaskAnswer): DetailsOutcome {
  if (answer.response.status !== 422) {
    return outcomeOf(answer);
  }
  const reasons = refusedFields(answer.error, answer.response, [
    'title',
    'description',
    'due_date',
  ]);
  return {
    kind: 'invalid',
    reasons: {
      ...(reasons.title !== undefined && { title: reasons.title }),
      ...(reasons.description !== undefined && { description: reasons.description }),
      ...(reasons.due_date !== undefined && { dueDate: reasons.due_date }),
    },
  };
}

export async function assignTask(taskId: string, userId: string): Promise<AssigneeOutcome> {
  const answer = await monolith.PUT('/api/v1/tasks/{id}/assignee', {
    params: { path: { id: taskId } },
    body: { user_id: Number(userId) },
  });
  return answer.response.status === 422 ? { kind: 'cannot-work' } : outcomeOf(answer);
}

export async function unassignTask(taskId: string): Promise<AssigneeOutcome> {
  return outcomeOf(
    await monolith.DELETE('/api/v1/tasks/{id}/assignee', { params: { path: { id: taskId } } }),
  );
}

export type TransitionWithReason = Extract<Transition, 'block' | 'cancel'>;
export type PlainTransition = Exclude<Transition, TransitionWithReason>;

const PATHS = {
  start: '/api/v1/tasks/{id}/start',
  submit_for_review: '/api/v1/tasks/{id}/submit-for-review',
  complete: '/api/v1/tasks/{id}/complete',
  request_changes: '/api/v1/tasks/{id}/request-changes',
  unblock: '/api/v1/tasks/{id}/unblock',
  block: '/api/v1/tasks/{id}/block',
  cancel: '/api/v1/tasks/{id}/cancel',
} as const;

export async function moveTask(
  taskId: string,
  transition: PlainTransition,
): Promise<TransitionOutcome> {
  return outcomeOf(await monolith.POST(PATHS[transition], { params: { path: { id: taskId } } }));
}

export async function moveTaskWithReason(
  taskId: string,
  transition: TransitionWithReason,
  reason: string,
): Promise<TransitionOutcome> {
  const answer = await monolith.POST(PATHS[transition], {
    params: { path: { id: taskId } },
    body: { reason },
  });
  if (answer.response.status !== 422) {
    return outcomeOf(answer);
  }
  return {
    kind: 'invalid',
    reasons: refusedFields(answer.error, answer.response, ['reason']),
  };
}

type TaskAnswer = {
  data?: components['schemas']['TaskResponseSchema'];
  error?: ErrorDocument | undefined;
  response: Response;
};

function outcomeOf({ data, response }: Omit<TaskAnswer, 'error'>): ChangeOutcome {
  if (data !== undefined) {
    return { kind: 'changed', task: taskFrom(data.data) };
  }
  switch (response.status) {
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 403:
      return { kind: 'not-allowed' };
    case 404:
      return { kind: 'not-here' };
    case 409:
      return { kind: 'changed-meanwhile' };
    default:
      throw new UnexpectedAnswerError(response);
  }
}
