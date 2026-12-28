import { useQueryClient } from '@tanstack/react-query';
import type { News } from '../ui/news';
import type { MemberRefusal } from './member-changes';
import { membersQuery } from './members';
import { forgetMayManageWorkspace, isStillMemberOf } from './workspaces';
import { NO_LONGER_MANAGES } from './words';

/** Asks again for what a refused change shows to be out of date, and then says why it was refused. */
export function useRefusedMemberChange(
  workspaceId: string,
  onNews: (news: News | undefined) => void,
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
        await forgetMayManageWorkspace(queryClient, workspaceId);
        await refreshMembers();
        say(NO_LONGER_MANAGES);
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
