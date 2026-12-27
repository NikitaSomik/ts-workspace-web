import type { Member } from '../workspaces/members';

const SOMEONE_GONE = 'Someone who left';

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
  const member = members.find(({ userId }) => userId === assigneeId);
  if (member?.name === undefined) {
    return SOMEONE_GONE;
  }
  return member.name;
}
