import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { Button } from '#components/ui/button';
import { dayInWords } from '../ui/day';
import { Message } from '../ui/message';
import type { News } from '../ui/news';
import { UNAVAILABLE } from '../ui/words';
import { SOMEONE_GONE } from '../workspaces/members';
import { NO_LONGER_MANAGES, ROLE_NAMES } from '../workspaces/words';
import { forgetMayManageWorkspace, isStillMemberOf } from '../workspaces/workspaces';
import { CancelInvitationButton } from './cancel-invitation-button';
import { sendInvitationAgain, type SendingAgainOutcome } from './invitation-changes';
import { forgetInvitation, invitationsQuery, type Invitation } from './invitation-list';
import { whyNotSent } from './words';

type InvitationRowProps = {
  workspaceId: string;
  invitation: Invitation;
  /** What is said when the row goes, and the place that loses the focus with it. */
  onNews: (news: News | undefined, from: Element | null) => void;
  onNoLongerManaging: (news: News, row: Element | null) => void;
};

export function InvitationRow({
  workspaceId,
  invitation,
  onNews,
  onNoLongerManaging,
}: InvitationRowProps) {
  const { id, email, role, status, inviterName } = invitation;
  const row = useRef<HTMLLIElement>(null);
  const queryClient = useQueryClient();
  const refreshInvitations = () =>
    queryClient.invalidateQueries({ queryKey: invitationsQuery(workspaceId).queryKey });

  const explainGone = async (words: string) => {
    // An invitation accepted meanwhile is a member now.
    await queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId] });
    onNews({ kind: 'refused', words }, row.current);
  };
  const stopManaging = async () => {
    await forgetMayManageWorkspace(queryClient, workspaceId);
    onNoLongerManaging({ kind: 'refused', words: NO_LONGER_MANAGES }, row.current);
  };

  const sending = useMutation({
    mutationFn: () => sendInvitationAgain({ workspaceId, invitationId: id }),
    onSuccess: async ({ kind }) => {
      switch (kind) {
        case 'sent':
          await refreshInvitations();
          break;
        case 'not-found':
          // When it is the user who is gone, the page says so once the list of workspaces does.
          if (await isStillMemberOf(queryClient, workspaceId)) {
            await explainGone(
              `The invitation to ${email} can’t be sent again: it was answered, cancelled or replaced by a newer one.`,
            );
          }
          break;
        case 'not-allowed':
          await stopManaging();
          break;
        case 'full':
        case 'emails-exhausted':
        case 'unanswered':
          break;
      }
    },
  });
  const refusal = refusalInWords(sending.isError, sending.data);

  return (
    <li
      ref={row}
      tabIndex={-1}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-3 outline-none first:border-t-0"
    >
      <div className="min-w-0 flex-1 basis-60 wrap-anywhere">
        <div className="font-medium">{email}</div>
        <div className="text-muted-foreground">
          {ROLE_NAMES[role]} · Invited by {inviterName ?? SOMEONE_GONE}
        </div>
        <div className="text-muted-foreground">{statusInWords(invitation)}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sending.isPending && <output>Sending…</output>}
        {sending.data?.kind === 'sent' && <output>Sent again.</output>}
        {(status === 'waiting' || status === 'expired') && (
          <Button
            variant="outline"
            aria-label={`Send again to ${email}`}
            disabled={sending.isPending}
            onClick={() => {
              onNews(undefined, row.current);
              sending.mutate();
            }}
          >
            Send again
          </Button>
        )}
        {status === 'waiting' && (
          <CancelInvitationButton
            workspaceId={workspaceId}
            invitation={invitation}
            onAsking={() => {
              onNews(undefined, row.current);
            }}
            onCancelled={() => {
              forgetInvitation(queryClient, workspaceId, id);
              void refreshInvitations();
              // The question had the focus until now, so there is nothing else to take it from.
              onNews(
                { kind: 'done', words: `The invitation to ${email} is cancelled.` },
                document.activeElement,
              );
            }}
            onGone={() => explainGone(`The invitation to ${email} isn’t waiting any more.`)}
            onNoLongerManaging={stopManaging}
          />
        )}
      </div>
      {refusal !== undefined && (
        <div className="basis-full">
          <Message>{refusal}</Message>
        </div>
      )}
    </li>
  );
}

function statusInWords({ status, expiresAt }: Invitation): string {
  switch (status) {
    case 'waiting':
      return `Waiting until ${dayInWords(expiresAt)}`;
    case 'expired':
      return `Expired ${dayInWords(expiresAt)}`;
    case 'declined':
      return 'Declined';
    case 'accepted':
      return 'Accepted';
    case 'cancelled':
      return 'Cancelled';
  }
}

function refusalInWords(
  hasFailed: boolean,
  outcome: SendingAgainOutcome | undefined,
): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'full':
    case 'emails-exhausted':
    case 'unanswered':
      return whyNotSent(outcome);
    case 'sent':
    case 'not-allowed':
    case 'not-found':
    case undefined:
      return undefined;
  }
}
