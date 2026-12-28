import type { QueryClient } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import { documentOf } from '../api/document-of';
import { profileQuery, type User } from '../auth/profile';
import type { Role } from '../workspaces/members';

/** An invitation as its link shows it to whoever has the link. */
export type InvitationByLink = {
  workspaceName: string;
  /** Missing when the account is gone. */
  inviterName: string | undefined;
  role: Role;
  email: string;
  expiresAt: Date;
};

export type AcceptanceOutcome =
  | { kind: 'joined'; workspaceId: string }
  | { kind: 'full' }
  | { kind: 'for-another-email' }
  | { kind: 'signed-out' }
  | { kind: 'not-found' };

export type DecliningOutcome = 'declined' | 'not-found';

/** The invitation, or `undefined` when the link leads to none that waits for an answer. */
export async function findInvitation(secret: string): Promise<InvitationByLink | undefined> {
  const answer = await monolith.POST('/api/v1/invitations/view', { body: { token: secret } });
  if (answer.response.status === 404) {
    return undefined;
  }
  const { attributes } = documentOf(answer).data;
  return {
    workspaceName: attributes.workspace_name,
    inviterName: attributes.inviter_name,
    role: attributes.role,
    email: attributes.email,
    expiresAt: new Date(attributes.expires_at),
  };
}

/** Who is signed in now, or nobody: the invitation is shown to both. */
export async function findSignedInUser(queryClient: QueryClient): Promise<User | undefined> {
  try {
    return await queryClient.fetchQuery({ ...profileQuery, staleTime: 0 });
  } catch (error) {
    if (error instanceof SignedOutError) {
      return undefined;
    }
    throw error;
  }
}

export async function acceptInvitation(secret: string): Promise<AcceptanceOutcome> {
  const { data, error, response } = await monolith.POST('/api/v1/invitations/accept', {
    body: { token: secret },
  });
  if (data !== undefined) {
    return { kind: 'joined', workspaceId: data.data.id };
  }
  switch (response.status) {
    case 401:
      return { kind: 'signed-out' };
    case 404:
      return { kind: 'not-found' };
    default:
      break;
  }
  const refusal = error?.errors[0];
  if (refusal !== undefined && 'code' in refusal) {
    switch (refusal.code) {
      case 'plan_limit_exceeded':
        return { kind: 'full' };
      case 'invitation_for_another_email':
        return { kind: 'for-another-email' };
    }
  }
  throw new UnexpectedAnswerError(response);
}

export async function declineInvitation(secret: string): Promise<DecliningOutcome> {
  const { response } = await monolith.POST('/api/v1/invitations/decline', {
    body: { token: secret },
  });
  switch (response.status) {
    case 204:
      return 'declined';
    case 404:
      return 'not-found';
    default:
      throw new UnexpectedAnswerError(response);
  }
}
