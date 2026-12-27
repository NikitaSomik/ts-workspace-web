import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { useAskBeforeLeaving } from '../ui/ask-before-leaving';
import { useFirstControl } from '../ui/focus';
import { Form } from '../ui/form';
import { PageTitle } from '../ui/page-title';
import { TextField } from '../ui/text-field';
import { UNAVAILABLE } from '../ui/words';
import { createWorkspace, whyNotName, type CreationOutcome } from './workspace-creation';
import { workspacesQuery } from './workspaces';

const OVER_THE_PLAN =
  'The Free plan includes one team workspace. To create another, move your team workspace to a paid plan.';

export function NewWorkspacePage() {
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ name?: string | undefined }>({});
  const field = useFirstControl<HTMLInputElement>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const creating = useMutation({
    mutationFn: createWorkspace,
    onSuccess: async (outcome) => {
      if (outcome.kind === 'created') {
        await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
      }
    },
  });
  const outcome = creating.data;
  // The page that follows still has to open, and the form is there until it does.
  const isCreated = outcome?.kind === 'created';
  const typedOrNot = name === '' ? 'untouched' : 'typed';
  const leaving = useAskBeforeLeaving(creating.isPending ? 'sending' : typedOrNot);

  function submit() {
    if (creating.isPending || isCreated) {
      return;
    }
    const trimmed = name.trim();
    const found = whyNotName(trimmed);
    setErrors({ name: found });
    creating.reset();
    if (found !== undefined) {
      return;
    }
    creating.mutate(trimmed, {
      onSuccess: (answer) => {
        if (answer.kind === 'invalid') {
          setErrors(answer.reasons);
        } else if (answer.kind === 'created' && !leaving.letGo()) {
          void navigate({
            to: '/workspaces/$workspaceId/tasks',
            params: { workspaceId: answer.workspace.id },
            // The way back leads to where the user came from, not to the form that is done with.
            replace: true,
            ignoreBlocker: true,
          });
        }
      },
    });
  }

  function giveUp() {
    if (canGoBack) {
      router.history.back({ ignoreBlocker: true });
    } else {
      void navigate({ to: '/', ignoreBlocker: true });
    }
  }

  return (
    <div className="flex max-w-lg flex-col gap-4 px-5 py-6">
      <PageTitle>New workspace</PageTitle>
      <p className="text-muted-foreground">You’ll be its owner, and can invite your team to it.</p>
      <Form errors={errors} refusal={refusalOf(creating.isError, outcome)} onSubmit={submit}>
        <TextField
          ref={field}
          label="Name"
          name="name"
          type="text"
          autoComplete="off"
          value={name}
          onChange={setName}
          error={errors.name}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={creating.isPending || isCreated}>
            Create workspace
          </Button>
          <Button variant="outline" disabled={creating.isPending || isCreated} onClick={giveUp}>
            Cancel
          </Button>
        </div>
      </Form>
      {leaving.question}
    </div>
  );
}

function refusalOf(hasFailed: boolean, outcome: CreationOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'over-the-plan':
      return OVER_THE_PLAN;
    case 'created':
    case 'invalid':
    case undefined:
      return undefined;
  }
}
