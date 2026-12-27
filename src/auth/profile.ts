import { queryOptions } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';

export type User = { id: string; name: string; email: string };

/** Who is signed in. The only way to learn it: scripts cannot read the session's cookies. */
export const profileQuery = queryOptions({
  queryKey: ['profile'],
  queryFn: async ({ signal }): Promise<User> => {
    const { data: document, response } = await monolith.GET('/api/v1/profile', { signal });
    if (response.status === 401) {
      throw new SignedOutError('Nobody is signed in');
    }
    if (document === undefined) {
      throw new UnexpectedAnswerError(response);
    }
    const { id, attributes } = document.data;
    return { id, name: attributes.name, email: attributes.email };
  },
});
