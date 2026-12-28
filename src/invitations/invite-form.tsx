import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '#components/ui/button';
import { useAskBeforeLeaving } from '../ui/ask-before-leaving';
import { moveFocus, useFirstControl } from '../ui/focus';
import { Form } from '../ui/form';
import { Notice } from '../ui/message';
import { SelectField } from '../ui/select-field';
import { TextField } from '../ui/text-field';
import { UNAVAILABLE, whyNotEmail } from '../ui/words';
import type { Role } from '../workspaces/members';
import { NO_LONGER_MANAGES, ROLE_NAMES } from '../workspaces/words';
import { forgetMayManageWorkspace, isStillMemberOf } from '../workspaces/workspaces';
import { invite, type InvitingOutcome, type NewInvitation } from './invitation-changes';
import { whyNotSent } from './words';

const ROLES = (['member', 'viewer', 'owner'] as const).map((role) => ({
  value: role,
  label: ROLE_NAMES[role],
}));

const WHAT_A_ROLE_DOES: Record<Role, string> = {
  member: 'Works on tasks and hosts meetings.',
  viewer: 'Can look at everything and change nothing.',
  owner: 'Manages the workspace, its members and its plan, and can remove anyone.',
};

export function InviteForm({ workspaceId }: { workspaceId: string }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('member');
  const [errors, setErrors] = useState<{ email?: string | undefined }>({});
  const emailField = useFirstControl<HTMLInputElement>();
  const submitButton = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  const inviting = useMutation({
    mutationFn: (invitation: NewInvitation) => invite(workspaceId, invitation),
    onSuccess: async ({ kind }) => {
      switch (kind) {
        case 'invited':
        case 'already-member':
        case 'already-invited':
          // The page beside the form shows who is in the workspace and who is invited.
          void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId] });
          break;
        case 'not-allowed':
          await forgetMayManageWorkspace(queryClient, workspaceId);
          break;
        case 'not-found':
          // The page says so once the list of workspaces does.
          await isStillMemberOf(queryClient, workspaceId);
          break;
        case 'invalid':
        case 'full':
        case 'emails-exhausted':
        case 'unanswered':
          break;
      }
    },
  });
  const typedOrNot = email.trim() === '' ? 'untouched' : 'typed';
  const leaving = useAskBeforeLeaving(inviting.isPending ? 'sending' : typedOrNot);

  function forgetWhatWasSaidOfTheAddress() {
    setErrors({});
    if (inviting.data?.kind === 'emails-exhausted') {
      inviting.reset();
    }
  }

  function submit() {
    const invitation = { email: email.trim(), role };
    const found = whyNotEmail(invitation.email);
    setErrors({ email: found });
    inviting.reset();
    if (found !== undefined) {
      return;
    }
    inviting.mutate(invitation, {
      onSuccess: (outcome) => {
        if (outcome.kind === 'invited') {
          if (!leaving.letGo()) {
            setEmail('');
            if (emailField.current !== null) {
              moveFocus({ to: emailField.current, from: submitButton.current });
            }
          }
        } else {
          setErrors({ email: whyNotThisAddress(outcome) });
        }
      },
    });
  }

  return (
    <>
      {inviting.isSuccess && inviting.data.kind === 'invited' && (
        <Notice>
          <span className="min-w-0 wrap-anywhere">
            Invitation sent to {inviting.variables.email}.
          </span>
        </Notice>
      )}
      <Form errors={errors} refusal={whyRefused(inviting.isError, inviting.data)} onSubmit={submit}>
        <TextField
          ref={emailField}
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(typed) => {
            setEmail(typed);
            forgetWhatWasSaidOfTheAddress();
          }}
          isReadOnly={inviting.isPending}
          error={errors.email}
        />
        <SelectField
          label="Role"
          name="role"
          options={ROLES}
          value={role}
          onChange={setRole}
          hint={WHAT_A_ROLE_DOES[role]}
        />
        <Button
          ref={submitButton}
          type="submit"
          className="self-start"
          disabled={inviting.isPending}
        >
          Send invitation
        </Button>
      </Form>
      {leaving.question}
    </>
  );
}

/** What is said under the email. */
function whyNotThisAddress(outcome: InvitingOutcome): string | undefined {
  switch (outcome.kind) {
    case 'invalid':
      return outcome.email;
    case 'already-member':
      return 'This person is already in the workspace.';
    case 'already-invited':
      return 'This address is already invited. You can send the invitation again.';
    case 'invited':
    case 'full':
    case 'emails-exhausted':
    case 'unanswered':
    case 'not-allowed':
    case 'not-found':
      return undefined;
  }
}

/** What is said over the form. */
function whyRefused(hasFailed: boolean, outcome: InvitingOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'full':
    case 'emails-exhausted':
    case 'unanswered':
      return whyNotSent(outcome);
    case 'not-allowed':
      return NO_LONGER_MANAGES;
    case 'not-found':
      return UNAVAILABLE;
    case 'invited':
    case 'invalid':
    case 'already-member':
    case 'already-invited':
    case undefined:
      return undefined;
  }
}
