import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { WorkspacesPage } from '../workspaces/workspaces-page';
import { workspacesQuery } from '../workspaces/workspaces';

export const Route = createFileRoute('/_signed-in/')({
  loader: async ({ context }) => {
    const [first, ...others] = await context.queryClient.fetchQuery({
      ...workspacesQuery,
      // Only a list known to be out of date, as after leaving a workspace, is asked for again.
      staleTime: Infinity,
    });
    if (first !== undefined && others.length === 0) {
      throw redirect({
        to: '/workspaces/$workspaceId/tasks',
        params: { workspaceId: first.id },
        replace: true,
      });
    }
  },
  component: Workspaces,
});

function Workspaces() {
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  return <WorkspacesPage workspaces={workspaces} />;
}
