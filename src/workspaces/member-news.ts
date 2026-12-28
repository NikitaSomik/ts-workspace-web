import { useQueryClient } from '@tanstack/react-query';
import type { MemberRefusal } from './member-changes';
import { membersQuery } from './members';
import { forgetMayManageWorkspace, isStillMemberOf, workspacesQuery } from './workspaces';

/** What the page says over the list, when the row it is about has changed or gone. */
export type MemberNews = { kind: 'done' | 'refused'; words: string };

/** Asks again for what a refused change shows to be out of date, and then says why it was refused. */
export function useRefusedMemberChange(
  workspaceId: string,
  onNews: (news: MemberNews | undefined) => void,
) {
  const queryClient = useQueryClient();
  const refreshMembers = () =>
    queryClient.invalidateQueries({ queryKey: membersQuery(workspaceId).queryKey });
  const say = (words: string) => {
    onNews({ kind: 'refused', words });
  };

  return async (refusal: MemberRefusal) => {
    switch (refusal) {
      case 'not-allowed':
        forgetMayManageWorkspace(queryClient, workspaceId);
        await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
        await refreshMembers();
        say('You can no longer manage the members of this workspace.');
        break;
      case 'not-found':
        // When it is the user who is gone, the page says so once the list of workspaces does.
        if (await isStillMemberOf(queryClient, workspaceId)) {
          await refreshMembers();
          say('They’re no longer in this workspace.');
        }
        break;
    }
  };
}
