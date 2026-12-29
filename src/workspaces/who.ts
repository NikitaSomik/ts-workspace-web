import { memberName, SOMEONE_GONE, type Member } from './members';

/** Whom names are said to, and the members they come from; `members` is missing until loaded. */
export type Names = { userId: string | undefined; members: Member[] | undefined };

export function whoInWords(personId: string, { userId, members }: Names): string {
  if (personId === userId) {
    return 'You';
  }
  if (members === undefined) {
    return 'A member';
  }
  return memberName(personId, members) ?? SOMEONE_GONE;
}
