import { createFileRoute, notFound } from '@tanstack/react-router';
import { OpenWorkspace } from '../workspaces/open-workspace';
import { WorkspaceOutOfReach } from '../workspaces/workspace-out-of-reach';
import { isMemberOf } from '../workspaces/workspaces';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId')({
  loader: async ({ context, params }) => {
    if (!(await isMemberOf(context.queryClient, params.workspaceId))) {
      throw notFound();
    }
  },
  component: Workspace,
  notFoundComponent: WorkspaceOutOfReach,
});

function Workspace() {
  const { workspaceId } = Route.useParams();
  return <OpenWorkspace workspaceId={workspaceId} />;
}
