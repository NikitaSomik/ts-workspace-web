import { queryOptions } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';

/** `name` is missing when the account is gone. */
export type Member = { userId: string; name: string | undefined; canWorkOnTasks: boolean };

export const membersQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ['workspaces', workspaceId, 'members'],
    queryFn: async ({ signal }): Promise<Member[]> => {
      const { data } = documentOf(
        await monolith.GET('/api/v1/workspaces/{id}/members', {
          params: { path: { id: workspaceId } },
          signal,
        }),
      );
      return data.map(({ attributes, relationships }) => ({
        userId: relationships.user.data.id,
        name: attributes.name,
        // The monolith gives other members' roles, not their permissions.
        canWorkOnTasks: attributes.role !== 'viewer',
      }));
    },
  });
