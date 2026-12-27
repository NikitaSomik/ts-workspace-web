import type { Member } from '../workspaces/members';

export const SOMEONE_GONE = 'Someone who left';

/** `members` is missing until they are loaded, and when they could not be. */
export function assigneeInWords(
  assigneeId: string | undefined,
  members: Member[] | undefined,
): string {
  if (assigneeId === undefined) {
    return 'No one yet';
  }
  if (members === undefined) {
    return 'Assigned';
  }
  return assigneeName(assigneeId, members) ?? SOMEONE_GONE;
}

export function assigneeName(
  assigneeId: string,
  members: Member[] | undefined,
): string | undefined {
  return members?.find(({ userId }) => userId === assigneeId)?.name;
}
