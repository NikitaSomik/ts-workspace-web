import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, notFound, Outlet, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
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
  const isMember = workspaces.some(({ id }) => id === workspaceId);
  // Already the next page's address while that page is still loading.
  const isLeaving = useLocation({
    select: ({ pathname }) => !pathname.startsWith(`/workspaces/${workspaceId}`),
  });
  const [wasShown, setWasShown] = useState(isMember);
  // The answer may change under an open page: the user left, or another one has signed in. The
  // page of someone who has just left stays until the next one opens.
  const isShown = isMember || (isLeaving && wasShown);
  if (isShown !== wasShown) {
    setWasShown(isShown);
  }
  return isShown ? <Outlet /> : <WorkspaceOutOfReach />;
}
