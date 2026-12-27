import { monolith } from '../api/client';
import { UnexpectedAnswerError } from '../api/errors';
import { refusedFields, retryAfterMinutes } from '../api/refusals';
import { signIn } from './session';

export type NewUser = { name: string; email: string; password: string };
export type RegistrationOutcome =
  | { kind: 'signed-in' }
  | { kind: 'registered' }
  | { kind: 'email-taken' }
  | { kind: 'invalid'; reasons: Partial<NewUser> }
  | { kind: 'throttled'; minutes: number | undefined };

/** Registers the user and signs them in; `registered` when only the second did not work. */
export async function registerAndSignIn(user: NewUser): Promise<RegistrationOutcome> {
  const { error, response } = await monolith.POST('/api/v1/auth/register', { body: user });
  switch (response.status) {
    case 201:
      return { kind: (await isSignedIn(user)) ? 'signed-in' : 'registered' };
    case 409:
      return { kind: 'email-taken' };
    case 422:
      return {
        kind: 'invalid',
        reasons: refusedFields(error, response, ['name', 'email', 'password']),
      };
    case 429:
      return { kind: 'throttled', minutes: retryAfterMinutes(response) };
    default:
      throw new UnexpectedAnswerError(response);
  }
}

async function isSignedIn({ email, password }: NewUser): Promise<boolean> {
  try {
    return (await signIn({ email, password })) === 'signed-in';
  } catch {
    // The account exists already: an error here would tell the user to register again.
    return false;
  }
}
