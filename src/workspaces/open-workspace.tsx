import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import { WorkspaceOutOfReach } from './workspace-out-of-reach';
import { workspacesQuery } from './workspaces';

export function OpenWorkspace({ workspaceId }: { workspaceId: string }) {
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
