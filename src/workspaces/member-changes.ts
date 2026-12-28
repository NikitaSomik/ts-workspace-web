import { monolith } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import type { Role } from './members';

/** `not-found`: the monolith does not show the member. They are gone, or the user is. */
export type MemberRefusal = 'not-allowed' | 'not-found';
export type RoleOutcome = 'changed' | MemberRefusal;
export type RemovalOutcome = 'removed' | MemberRefusal;
/** `not-found`: the user was taken out before they left. */
export type LeavingOutcome = 'left' | 'last-owner' | 'not-found';

type Place = { workspaceId: string; userId: string };

export async function changeRole({ workspaceId, userId }: Place, role: Role): Promise<RoleOutcome> {
  const { response } = await monolith.PUT('/api/v1/workspaces/{id}/members/{userId}', {
    params: { path: { id: workspaceId, userId: Number(userId) } },
    body: { role },
  });
  return response.status === 200 ? 'changed' : refusalOf(response);
}

export async function removeMember({ workspaceId, userId }: Place): Promise<RemovalOutcome> {
  const { response } = await monolith.DELETE('/api/v1/workspaces/{id}/members/{userId}', {
    params: { path: { id: workspaceId, userId: Number(userId) } },
  });
  return response.status === 204 ? 'removed' : refusalOf(response);
}

export async function leaveWorkspace(workspaceId: string): Promise<LeavingOutcome> {
  const { response } = await monolith.POST('/api/v1/workspaces/{id}/leave', {
    params: { path: { id: workspaceId } },
  });
  switch (response.status) {
    case 204:
      return 'left';
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 404:
      return 'not-found';
    case 409:
      return 'last-owner';
    default:
      throw new UnexpectedAnswerError(response);
  }
}

function refusalOf(response: Response): MemberRefusal {
  switch (response.status) {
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
