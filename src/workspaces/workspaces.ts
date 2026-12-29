import { queryOptions, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';
import type { components } from '../api/generated/monolith';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';

type Permission = components['schemas']['WorkspacePermission'];

/** `permissions` are the user's own in this workspace. */
export type Workspace = { id: string; name: string; permissions: Permission[] };

export function workspaceFrom({
  id,
  attributes,
}: components['schemas']['WorkspaceResource']): Workspace {
  return { id, name: attributes.name, permissions: attributes.permissions };
}

/** The workspaces the user is a member of. */
export const workspacesQuery = queryOptions({
  queryKey: ['workspaces'],
  queryFn: async ({ signal }): Promise<Workspace[]> => {
    const { data } = documentOf(await monolith.GET('/api/v1/workspaces', { signal }));
    return data.map(workspaceFrom);
  },
});

/** Whether the user is a member; a workspace joined a moment ago is not in the kept answer yet. */
export async function isMemberOf(queryClient: QueryClient, workspaceId: string): Promise<boolean> {
  const isListed = (workspaces: Workspace[]) => workspaces.some(({ id }) => id === workspaceId);
  if (isListed(await queryClient.ensureQueryData(workspacesQuery))) {
    return true;
  }
  return isListed(await queryClient.fetchQuery({ ...workspacesQuery, staleTime: 0 }));
}

/** For a list in the workspace that answered 404: the page learns that the user is out from here. */
export function askForWorkspacesAgain(queryClient: QueryClient) {
  void queryClient.invalidateQueries(
    { queryKey: workspacesQuery.queryKey, exact: true },
    { cancelRefetch: false },
  );
}

/** Whether the user is a member now, as the monolith answers anew. */
export async function isStillMemberOf(queryClient: QueryClient, workspaceId: string) {
  const workspaces = await queryClient.fetchQuery({ ...workspacesQuery, staleTime: 0 });
  return workspaces.some(({ id }) => id === workspaceId);
}

/** Whether the user may create and change the tasks of the workspace. */
export function useMayWorkOnTasks(workspaceId: string): boolean {
  return useHasPermission(workspaceId, 'work_on_tasks');
}

/** Whether the user may delete the tasks of the workspace. */
export function useMayDeleteTasks(workspaceId: string): boolean {
  return useHasPermission(workspaceId, 'delete_tasks');
}

/** Whether the user may start meetings in the workspace. */
export function useMayHostMeetings(workspaceId: string): boolean {
  return useHasPermission(workspaceId, 'host_meetings');
}

/** Whether the user may change who is in the workspace, and as what. */
export function useMayManageWorkspace(workspaceId: string): boolean {
  return useHasPermission(workspaceId, 'manage_workspace');
}

/** What the monolith has just refused is not offered again, whether or not the list is answered. */
export function stopOfferingToManage(queryClient: QueryClient, workspaceId: string) {
  queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) =>
    workspaces?.map((workspace) =>
      workspace.id === workspaceId ? withoutManaging(workspace) : workspace,
    ),
  );
}

/** For a refused change: also asks again for what it shows to be out of date. */
export async function forgetMayManageWorkspace(queryClient: QueryClient, workspaceId: string) {
  stopOfferingToManage(queryClient, workspaceId);
  await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
  // Its members say what the user is now.
  void queryClient.invalidateQueries({ queryKey: [...workspacesQuery.queryKey, workspaceId] });
}

const withoutManaging = (workspace: Workspace): Workspace => ({
  ...workspace,
  permissions: workspace.permissions.filter((permission) => permission !== 'manage_workspace'),
});

function useHasPermission(workspaceId: string, permission: Permission): boolean {
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  return workspace?.permissions.includes(permission) ?? false;
}
