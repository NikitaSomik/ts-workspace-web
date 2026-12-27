import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';

export type Workspace = { id: string; name: string };

/** The workspaces the user is a member of. */
export const workspacesQuery = queryOptions({
  queryKey: ['workspaces'],
  queryFn: async ({ signal }): Promise<Workspace[]> => {
    const { data } = documentOf(await monolith.GET('/api/v1/workspaces', { signal }));
    return data.map(({ id, attributes }) => ({ id, name: attributes.name }));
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
