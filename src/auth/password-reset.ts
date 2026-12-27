import { monolith } from '../api/client';
import { UnexpectedAnswerError } from '../api/errors';
import { refusedFields, retryAfterMinutes } from '../api/refusals';

export type ResetLinkOutcome =
  | { kind: 'accepted' }
  | { kind: 'invalid'; reasons: { email?: string } }
  | { kind: 'throttled'; minutes: number | undefined };

/** Asks for the letter. `accepted` does not tell whether the email has an account. */
export async function requestResetLink(email: string): Promise<ResetLinkOutcome> {
  const { error, response } = await monolith.POST('/api/v1/auth/password-reset-links', {
    body: { email },
  });
  switch (response.status) {
    case 202:
      return { kind: 'accepted' };
    case 422:
      return { kind: 'invalid', reasons: refusedFields(error, response, ['email']) };
    case 429:
      return { kind: 'throttled', minutes: retryAfterMinutes(response) };
    default:
      throw new UnexpectedAnswerError(response);
  }
}

export type NewPasswordOutcome =
  | { kind: 'changed' }
  | { kind: 'link-not-found' }
  | { kind: 'invalid'; reasons: { password?: string } }
  | { kind: 'throttled'; minutes: number | undefined };

/** Sets the password by the secret of the letter's link; every session of the user ends. */
export async function setNewPassword(link: {
  token: string;
  password: string;
}): Promise<NewPasswordOutcome> {
  const { error, response } = await monolith.POST('/api/v1/auth/password-resets', { body: link });
  switch (response.status) {
    case 204:
      return { kind: 'changed' };
    case 404:
      return { kind: 'link-not-found' };
    case 422:
      return { kind: 'invalid', reasons: refusedFields(error, response, ['password']) };
    case 429:
      return { kind: 'throttled', minutes: retryAfterMinutes(response) };
    default:
      throw new UnexpectedAnswerError(response);
  }
}
