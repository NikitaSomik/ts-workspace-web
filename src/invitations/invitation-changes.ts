import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import type { operations } from '../api/generated/monolith';
import { refusedFields, retryAfterMinutes } from '../api/refusals';
import type { Role } from '../workspaces/members';

type Refusals = operations['post_api_workspace_invitation_send_again']['responses'];
type RefusedSending =
  | Refusals[403]['content']['application/vnd.api+json']
  | Refusals[429]['content']['application/vnd.api+json'];

/** Who takes the places of the plan. */
export type Places = { limit: number; members: number; invitations: number };

/** Why no email leaves. */
export type SendingRefusal =
  /** `places` is missing when the monolith does not count them. */
  | { kind: 'full'; places: Places | undefined }
  /** The address has got as many emails as it may without an answer. */
  | { kind: 'emails-exhausted'; minutes: number | undefined }
  /** Too many invitations the user sent are not accepted. */
  | { kind: 'unanswered'; minutes: number | undefined };

export type InvitingOutcome =
  | { kind: 'invited' }
  | { kind: 'invalid'; email: string | undefined }
  | { kind: 'already-member' | 'already-invited' }
  | SendingRefusal
  | { kind: 'not-allowed' }
  /** The user is out of the workspace. */
  | { kind: 'not-found' };

export type SendingAgainOutcome =
  | { kind: 'sent' }
  | SendingRefusal
  | { kind: 'not-allowed' }
  /** The invitation was answered or cancelled, or the user is out of the workspace. */
  | { kind: 'not-found' };

export type CancellationOutcome = 'cancelled' | 'not-allowed' | 'not-found';

type Place = { workspaceId: string; invitationId: string };

export type NewInvitation = { email: string; role: Role };

export async function invite(
  workspaceId: string,
  invitation: NewInvitation,
): Promise<InvitingOutcome> {
  const { error, response } = await monolith.POST('/api/v1/workspaces/{id}/invitations', {
    params: { path: { id: workspaceId } },
    body: invitation,
  });
  switch (response.status) {
    case 201:
      return { kind: 'invited' };
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 404:
      return { kind: 'not-found' };
    case 422:
      return { kind: 'invalid', email: refusedFields(error, response, ['email']).email };
    default:
      break;
  }
  const refusal = error?.errors[0];
  if (refusal !== undefined && 'code' in refusal) {
    switch (refusal.code) {
      case 'already_member':
        return { kind: 'already-member' };
      case 'already_invited':
        return { kind: 'already-invited' };
      case 'plan_limit_exceeded':
      case 'invitation_emails_exhausted':
      case 'unanswered_invitations':
      case undefined:
        break;
    }
  }
  return refusalOf(error, response);
}

export async function sendInvitationAgain({
  workspaceId,
  invitationId,
}: Place): Promise<SendingAgainOutcome> {
  const { error, response } = await monolith.POST(
    '/api/v1/workspaces/{id}/invitations/{invitationId}/send-again',
    { params: { path: { id: workspaceId, invitationId } } },
  );
  switch (response.status) {
    case 200:
      return { kind: 'sent' };
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 404:
      return { kind: 'not-found' };
    default:
      return refusalOf(error, response);
  }
}

export async function cancelInvitation({
  workspaceId,
  invitationId,
}: Place): Promise<CancellationOutcome> {
  const { response } = await monolith.DELETE('/api/v1/workspaces/{id}/invitations/{invitationId}', {
    params: { path: { id: workspaceId, invitationId } },
  });
  switch (response.status) {
    case 204:
      return 'cancelled';
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 403:
      return 'not-allowed';
    case 404:
      return 'not-found';
    default:
      throw new UnexpectedAnswerError(response);
  }
}

/** Reads the refusals that a new invitation and one sent again share. */
export function refusalOf(
  document: RefusedSending | undefined,
  response: Response,
): SendingRefusal | { kind: 'not-allowed' } {
  const refusal = document?.errors[0];
  switch (refusal?.code) {
    case 'plan_limit_exceeded':
      return { kind: 'full', places: 'meta' in refusal ? refusal.meta : undefined };
    case 'invitation_emails_exhausted':
      return { kind: 'emails-exhausted', minutes: retryAfterMinutes(response) };
    case 'unanswered_invitations':
      return { kind: 'unanswered', minutes: retryAfterMinutes(response) };
    case undefined:
      break;
  }
  if (response.status === 403) {
    return { kind: 'not-allowed' };
  }
  throw new UnexpectedAnswerError(response);
}
