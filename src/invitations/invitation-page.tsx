import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { useState } from 'react';
import { Button, buttonVariants } from '#components/ui/button';
import { AccessPage } from '../auth/access-page';
import type { User } from '../auth/profile';
import { signOut } from '../auth/session';
import { dayInWords } from '../ui/day';
import { Message } from '../ui/message';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import type { Role } from '../workspaces/members';
import {
  acceptInvitation,
  declineInvitation,
  type AcceptanceOutcome,
  type InvitationByLink,
} from './invitation-answer';
import { invitationSecret } from './invitation-secret';

type Opened = {
  secret: string;
  invitation: InvitationByLink;
  /** Who is signed in, if anyone is. */
  user: User | undefined;
};

type InvitationPageProps = {
  /** Missing when the link leads to no invitation that waits for an answer. */
  opened: Opened | undefined;
  onJoined: (workspaceId: string) => Promise<void>;
  onSignedOut: () => Promise<void>;
  /** The invitation or who is signed in is not what the page shows. */
  onOutdated: () => Promise<void>;
};

const AS_A_ROLE: Record<Role, string> = {
  owner: 'an owner',
  member: 'a member',
  viewer: 'a viewer',
};

export function InvitationPage({ opened, ...answers }: InvitationPageProps) {
  const [isDeclined, setIsDeclined] = useState(false);

  if (isDeclined) {
    return (
      <AccessPage title="Invitation declined">
        <p>You haven’t joined the workspace, and the link no longer works.</p>
        <WayOut />
      </AccessPage>
    );
  }
  if (opened === undefined) {
    return (
      <AccessPage title="This invitation no longer works">
        <p>
          It was answered, cancelled or replaced by a newer one, or it has expired. Ask for a new
          one.
        </p>
        <WayOut />
      </AccessPage>
    );
  }
  const { invitation, user } = opened;
  if (user !== undefined && user.email !== invitation.email) {
    return (
      <ForAnotherEmail invitation={invitation} user={user} onSignedOut={answers.onSignedOut} />
    );
  }
  return (
    <WaitingInvitation
      opened={opened}
      onDeclined={() => {
        setIsDeclined(true);
      }}
      {...answers}
    />
  );
}

const WayOut = () => (
  <p>
    <Link to="/">Go to your workspaces</Link>
  </p>
);

type ForAnotherEmailProps = Pick<InvitationPageProps, 'onSignedOut'> & {
  invitation: InvitationByLink;
  user: User;
};

function ForAnotherEmail({ invitation, user, onSignedOut }: ForAnotherEmailProps) {
  const leaving = useMutation({ mutationFn: signOut, onSuccess: onSignedOut });

  return (
    <AccessPage title="This invitation is for another email">
      {leaving.isError && (
        <Message>You’re still signed in: Workspace isn’t answering. Try again.</Message>
      )}
      <p>
        It’s for {invitation.email}, and you’re signed in as {user.email}.
      </p>
      <Button
        disabled={leaving.isPending}
        onClick={() => {
          leaving.mutate();
        }}
      >
        Sign out and use another account
      </Button>
      <WayOut />
    </AccessPage>
  );
}

type WaitingInvitationProps = Omit<InvitationPageProps, 'opened'> & {
  opened: Opened;
  onDeclined: () => void;
};

function WaitingInvitation({
  opened: { secret, invitation, user },
  onDeclined,
  onJoined,
  onSignedOut,
  onOutdated,
}: WaitingInvitationProps) {
  const { workspaceName, inviterName, role, email, expiresAt } = invitation;
  const accepting = useMutation({
    mutationFn: () => acceptInvitation(secret),
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case 'joined':
          invitationSecret.forget(secret);
          await onJoined(outcome.workspaceId);
          break;
        case 'signed-out':
          await onSignedOut();
          break;
        case 'for-another-email':
        case 'not-found':
          await onOutdated();
          break;
        case 'full':
          break;
      }
    },
  });
  const refusal = whyNotJoined(accepting.isError, accepting.data, invitation);

  return (
    <AccessPage title={`Join ${workspaceName}`}>
      {refusal !== undefined && <Message>{refusal}</Message>}
      <p>
        {inviterName === undefined ? 'You’re invited' : `${inviterName} invites you`} to join this
        workspace as {AS_A_ROLE[role]}.
      </p>
      <p className="text-muted-foreground">
        The invitation is for {email} and works until {dayInWords(expiresAt)}.
      </p>
      <div className="flex flex-col gap-2">
        {user === undefined ? (
          <SignedOutChoices email={email} />
        ) : (
          <Button
            disabled={accepting.isPending || accepting.data?.kind === 'joined'}
            onClick={() => {
              accepting.mutate();
            }}
          >
            Accept
          </Button>
        )}
        <DeclineButton
          secret={secret}
          workspaceName={workspaceName}
          isDisabled={accepting.isPending || accepting.data?.kind === 'joined'}
          onDeclined={onDeclined}
          onOutdated={onOutdated}
        />
      </div>
    </AccessPage>
  );
}

/** The email goes along with the history's entry, not in the address. */
function SignedOutChoices({ email }: { email: string }) {
  return (
    <>
      <Link
        to="/register"
        search={{ redirect: '/invitation' }}
        state={{ email }}
        className={buttonVariants()}
      >
        Create account
      </Link>
      <Link
        to="/sign-in"
        search={{ redirect: '/invitation' }}
        state={{ email }}
        className={cn(buttonVariants({ variant: 'outline' }))}
      >
        Sign in
      </Link>
    </>
  );
}

type DeclineButtonProps = Pick<InvitationPageProps, 'onOutdated'> & {
  secret: string;
  workspaceName: string;
  isDisabled: boolean;
  onDeclined: () => void;
};

function DeclineButton({
  secret,
  workspaceName,
  isDisabled,
  onDeclined,
  onOutdated,
}: DeclineButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const declining = useMutation({
    mutationFn: () => declineInvitation(secret),
    onSuccess: async (outcome) => {
      setIsAsking(false);
      switch (outcome) {
        case 'declined':
          invitationSecret.forget(secret);
          onDeclined();
          break;
        case 'not-found':
          await onOutdated();
          break;
      }
    },
  });

  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        disabled={isDisabled}
        onClick={() => {
          setIsAsking(true);
        }}
      >
        Decline
      </Button>
      <Question
        isOpen={isAsking}
        title={`Decline the invitation to ${workspaceName}?`}
        yes="Decline"
        no="Keep invitation"
        tone="losing"
        isSending={declining.isPending}
        refusal={declining.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          declining.mutate();
        }}
        onNo={() => {
          declining.reset();
          setIsAsking(false);
        }}
      >
        The link will stop working for good. To join later, you’ll need a new invitation.
      </Question>
    </>
  );
}

function whyNotJoined(
  hasFailed: boolean,
  outcome: AcceptanceOutcome | undefined,
  { inviterName, expiresAt }: InvitationByLink,
): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  if (outcome?.kind === 'full') {
    return `This workspace has no free places. Ask ${inviterName ?? 'an owner'} to free a place, then accept by ${dayInWords(expiresAt)}.`;
  }
  return undefined;
}
