import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import { cancelInvitation } from './invitation-changes';
import type { Invitation } from './invitation-list';

type CancelInvitationButtonProps = {
  workspaceId: string;
  invitation: Invitation;
  onAsking: () => void;
  onCancelled: () => Promise<void>;
  /** It was answered or cancelled meanwhile. */
  onGone: () => Promise<void>;
  onNoLongerManaging: () => Promise<void>;
};

export function CancelInvitationButton({
  workspaceId,
  invitation: { id, email },
  onAsking,
  onCancelled,
  onGone,
  onNoLongerManaging,
}: CancelInvitationButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const cancellation = useMutation({
    mutationFn: () => cancelInvitation({ workspaceId, invitationId: id }),
    onSuccess: async (outcome) => {
      setIsAsking(false);
      switch (outcome) {
        case 'cancelled':
          await onCancelled();
          break;
        case 'not-found':
          await onGone();
          break;
        case 'not-allowed':
          await onNoLongerManaging();
          break;
      }
    },
  });

  return (
    <>
      <Button
        variant="outline"
        aria-label={`Cancel the invitation to ${email}`}
        aria-haspopup="dialog"
        onClick={() => {
          onAsking();
          setIsAsking(true);
        }}
      >
        Cancel
      </Button>
      <Question
        isOpen={isAsking}
        title={`Cancel the invitation to ${email}?`}
        yes="Cancel invitation"
        no="Keep invitation"
        tone="losing"
        isSending={cancellation.isPending}
        refusal={cancellation.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          cancellation.mutate();
        }}
        onNo={() => {
          cancellation.reset();
          setIsAsking(false);
        }}
      >
        The link in the email will stop working for good.
      </Question>
    </>
  );
}
