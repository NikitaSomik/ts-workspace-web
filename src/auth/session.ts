import { monolith } from '../api/client';
import { UnexpectedAnswerError } from '../api/errors';

export type Credentials = { email: string; password: string };
export type SignInOutcome = 'signed-in' | 'wrong-credentials' | 'too-many-attempts';

export async function signIn(credentials: Credentials): Promise<SignInOutcome> {
  const { response } = await monolith.POST('/api/v1/auth/login', { body: credentials });
  switch (response.status) {
    case 204:
      return 'signed-in';
    case 401:
      return 'wrong-credentials';
    case 429:
      return 'too-many-attempts';
    default:
      throw new UnexpectedAnswerError(response);
  }
}

export async function signOut(): Promise<void> {
  const { response } = await monolith.POST('/api/v1/auth/logout');
  if (!response.ok) {
    throw new UnexpectedAnswerError(response);
  }
}
