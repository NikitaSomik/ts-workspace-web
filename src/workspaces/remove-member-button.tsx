import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { closeQuestionAtOnce } from '../ui/focus';
import { focusPageTitle } from '../ui/page-title';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import { removeMember } from './member-changes';
import { useRefusedMemberChange } from './member-news';
import type { News } from '../ui/news';
import { membersQuery, nameOf, type Member } from './members';
import { isStillMemberOf } from './workspaces';

type RemoveMemberButtonProps = {
  workspaceId: string;
  member: Member;
  onNews: (news: News | undefined) => void;
};

export function RemoveMemberButton({ workspaceId, member, onNews }: RemoveMemberButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const explainRefusal = useRefusedMemberChange(workspaceId, onNews);
  const name = nameOf(member);

  function goOnWithoutThem() {
    const { queryKey } = membersQuery(workspaceId);
    queryClient.setQueryData(queryKey, (members) =>
      members?.filter(({ userId }) => userId !== member.userId),
    );
    void queryClient.invalidateQueries({ queryKey });
    setIsAsking(false);
    onNews({ kind: 'done', words: `${name} is removed.` });
    // The question had the focus until now, so there is nothing else to take it from.
    focusPageTitle();
  }

  const removal = useMutation({
    mutationFn: () => removeMember({ workspaceId, userId: member.userId }),
    onSuccess: async (outcome) => {
      switch (outcome) {
        case 'removed':
          goOnWithoutThem();
          break;
        case 'not-found':
          // Someone removed meanwhile is as good as removed; a workspace left is out of reach, and
          // its page says so once the list of workspaces no longer has it.
          if (await isStillMemberOf(queryClient, workspaceId)) {
            goOnWithoutThem();
          }
          break;
        case 'not-allowed':
          closeQuestionAtOnce(() => {
            setIsAsking(false);
          });
          await explainRefusal(outcome);
          break;
      }
    },
  });

  return (
    <>
      <Button
        variant="outline"
        aria-label={`Remove ${name}`}
        aria-haspopup="dialog"
        onClick={() => {
          onNews(undefined);
          setIsAsking(true);
        }}
      >
        Remove
      </Button>
      <Question
        isOpen={isAsking}
        title={`Remove ${name}?`}
        yes="Remove member"
        no="Keep member"
        tone="losing"
        isSending={removal.isPending}
        refusal={removal.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          removal.mutate();
        }}
        onNo={() => {
          removal.reset();
          setIsAsking(false);
        }}
      >
        They’ll lose access to the workspace at once. Their unfinished tasks will have no assignee.
      </Question>
    </>
  );
}
