import { useMutation, useQueryClient } from '@tanstack/react-query';
import { membersQuery } from '../workspaces/members';
import { workspacesQuery } from '../workspaces/workspaces';
import type { AssigneeOutcome, DetailsOutcome, TransitionOutcome } from './task-changes';
import { taskHistoryKey } from './task-history';
import { taskQuery, workspaceTasksKey } from './task-list';

/** What is changed: a task, or a workspace that gets a new one. */
export type ChangedPlace = { workspaceId: string; taskId: string | undefined };

/** What a change of the task is found under while it is being sent. */
export const taskChangeKey = (taskId: string) => ['tasks', taskId, 'change'] as const;

/** Sends a change of a task, and asks again for what its outcome has made out of date. */
export function useTaskChange<
  Change,
  Outcome extends DetailsOutcome | AssigneeOutcome | TransitionOutcome,
>({ workspaceId, taskId }: ChangedPlace, send: (change: Change) => Promise<Outcome>) {
  const queryClient = useQueryClient();
  // A first request still on its way would be reused, though it was read before the change.
  const refreshHistory = async (changedId: string) => {
    await queryClient.cancelQueries({ queryKey: taskHistoryKey(changedId) });
    await queryClient.invalidateQueries({ queryKey: taskHistoryKey(changedId) });
  };
  const refreshLists = () =>
    void queryClient.invalidateQueries({ queryKey: workspaceTasksKey(workspaceId) });

  return useMutation({
    mutationFn: send,
    // Two changes of one task go one after the other, so what is chosen last is what stays.
    ...(taskId !== undefined && {
      mutationKey: taskChangeKey(taskId),
      scope: { id: `task-${taskId}` },
    }),
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case 'changed': {
          const { queryKey } = taskQuery(outcome.task.id);
          // An answer still on its way may be from before the change.
          await queryClient.cancelQueries({ queryKey });
          queryClient.setQueryData(queryKey, outcome.task);
          void refreshHistory(outcome.task.id);
          refreshLists();
          break;
        }
        case 'changed-meanwhile':
          refreshLists();
          if (taskId !== undefined) {
            await queryClient.cancelQueries({ queryKey: taskQuery(taskId).queryKey });
            // The explanation comes together with the task as it is now. Without an answer the
            // change has failed: what is on the screen must not be called current.
            await queryClient.fetchQuery({ ...taskQuery(taskId), staleTime: 0, retry: false });
            void refreshHistory(taskId);
          }
          break;
        case 'not-here':
          refreshLists();
          if (taskId !== undefined) {
            queryClient.setQueryData(taskQuery(taskId).queryKey, null);
          }
          break;
        case 'not-allowed':
          await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
          break;
        case 'cannot-work':
          void queryClient.invalidateQueries({ queryKey: membersQuery(workspaceId).queryKey });
          break;
        case 'invalid':
          break;
      }
    },
  });
}
