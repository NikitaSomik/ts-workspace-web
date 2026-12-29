import { memberName, SOMEONE_GONE, type Member } from '../workspaces/members';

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
  return memberName(assigneeId, members) ?? SOMEONE_GONE;
}
