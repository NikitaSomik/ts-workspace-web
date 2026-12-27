import { queryOptions } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';

export type User = { id: string; name: string; email: string };

/** Who is signed in. The only way to learn it: scripts cannot read the session's cookies. */
export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: async ({ signal }): Promise<User> => {
    const { id, attributes } = documentOf(await monolith.GET('/api/v1/profile', { signal })).data;
    return { id, name: attributes.name, email: attributes.email };
  },
});
