import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter, type LinkOptions } from '@tanstack/react-router';
import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import { isStillMemberOf, workspacesQuery } from '../workspaces/workspaces';
import { useTellDeleted } from './deletion-notice';
import type { Task } from './task';
import { taskQuery, workspaceTasksKey } from './task-list';
import { taskChangeKey } from './use-task-change';

export type DeletionOutcome =
  | { kind: 'deleted' }
  | { kind: 'not-allowed' }
  /** The monolith does not show the task: it is deleted, or the user has left the workspace. */
  | { kind: 'not-found' };

export async function deleteTask(taskId: string): Promise<DeletionOutcome> {
  const { response } = await monolith.DELETE('/api/v1/tasks/{id}', {
    params: { path: { id: taskId } },
  });
  switch (response.status) {
    case 204:
      return { kind: 'deleted' };
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 403:
      return { kind: 'not-allowed' };
    case 404:
      return { kind: 'not-found' };
    default:
      throw new UnexpectedAnswerError(response);
  }
}

type TaskDeletion = {
  /** The page beside the task, which the panel closes to. */
  page: LinkOptions;
  onRefused: () => void;
};

/**
 * Deletes the task after the changes still on their way, and closes its panel onto the page
 * without it. Its outcome is acted on here, where it survives the panel going away meanwhile.
 */
export function useTaskDeletion(task: Task, { page, onRefused }: TaskDeletion) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const tellDeleted = useTellDeleted();

  async function closeDeleted() {
    await queryClient.cancelQueries({ queryKey: taskQuery(task.id).queryKey });
    await queryClient.invalidateQueries({ queryKey: workspaceTasksKey(task.workspaceId) });
    // The task's address is not left for Back to lead to.
    await navigate({ ...page, replace: true, resetScroll: false });
    queryClient.removeQueries({ queryKey: taskQuery(task.id).queryKey });
    tellDeleted({ title: task.title, href: router.state.location.href });
  }

  return useMutation({
    mutationFn: () => deleteTask(task.id),
    mutationKey: taskChangeKey(task.id),
    scope: { id: `task-${task.id}` },
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case 'deleted':
          await closeDeleted();
          break;
        case 'not-found':
          // A task deleted by someone else is as good as deleted; a workspace left is out of
          // reach, and its page says so once the list of workspaces no longer has it.
          if (await isStillMemberOf(queryClient, task.workspaceId)) {
            await closeDeleted();
          }
          break;
        case 'not-allowed':
          onRefused();
          await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
          break;
      }
    },
  });
}
