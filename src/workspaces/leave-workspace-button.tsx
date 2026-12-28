import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import { leaveWorkspace, type LeavingOutcome } from './member-changes';
import { workspacesQuery } from './workspaces';

const ONLY_OWNER = 'You’re the only owner. Make someone else an owner first.';

export function LeaveWorkspaceButton({ workspaceId }: { workspaceId: string }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const leaving = useMutation({
    mutationFn: () => leaveWorkspace(workspaceId),
    onSuccess: async (outcome) => {
      switch (outcome) {
        case 'last-owner':
          break;
        case 'left':
        case 'not-found':
          // The first page asks for the list anew. Asked for here, it would put "out of reach"
          // in place of this page before that one opens.
          // One asked for before leaving still has this workspace.
          await queryClient.cancelQueries({ queryKey: workspacesQuery.queryKey, exact: true });
          await queryClient.invalidateQueries({
            queryKey: workspacesQuery.queryKey,
            exact: true,
            refetchType: 'none',
          });
          await navigate({ to: '/', replace: true });
          break;
      }
    },
  });

  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => {
          setIsAsking(true);
        }}
      >
        Leave workspace
      </Button>
      <Question
        isOpen={isAsking}
        title="Leave this workspace?"
        yes="Leave workspace"
        no="Stay"
        tone="losing"
        isSending={leaving.isPending}
        refusal={refusalOf(leaving.isError, leaving.data)}
        onYes={() => {
          leaving.mutate();
        }}
        onNo={() => {
          leaving.reset();
          setIsAsking(false);
        }}
      >
        You’ll lose access at once, and your unfinished tasks will have no assignee. To come back,
        you’ll need a new invitation.
      </Question>
    </>
  );
}

function refusalOf(hasFailed: boolean, outcome: LeavingOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  return outcome === 'last-owner' ? ONLY_OWNER : undefined;
}
