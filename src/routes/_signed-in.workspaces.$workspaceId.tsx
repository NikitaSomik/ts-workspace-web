import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, notFound, Outlet } from '@tanstack/react-router';
import { WorkspaceOutOfReach } from '../workspaces/workspace-out-of-reach';
import { isMemberOf, workspacesQuery } from '../workspaces/workspaces';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId')({
  loader: async ({ context, params }) => {
    if (!(await isMemberOf(context.queryClient, params.workspaceId))) {
      throw notFound();
    }
  },
  component: OpenWorkspace,
  notFoundComponent: WorkspaceOutOfReach,
});

function OpenWorkspace() {
  const { workspaceId } = Route.useParams();
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  // The answer may change under an open page: the user left, or another one has signed in.
  if (!workspaces.some(({ id }) => id === workspaceId)) {
    return <WorkspaceOutOfReach />;
  }
  return <Outlet />;
}
