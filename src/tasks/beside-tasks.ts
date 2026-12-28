import { linkOptions } from '@tanstack/react-router';

/** The list of tasks that a panel closes to, filtered as it was. */
export const besideTasks = (workspaceId: string) =>
  linkOptions({
    to: '/workspaces/$workspaceId/tasks',
    params: { workspaceId },
    search: true,
  });
