import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../ui/button';
import { TextField } from '../ui/text-field';
import { AccessForm, AccessPage } from './access-page';
import { setNewPassword } from './password-reset';
import { PASSWORD_RULE, whyNotDone, whyNotNewPassword } from './words';

type ResetPasswordPageProps = {
  /** The secret of the letter's link; empty when the link was cut short. */
  token: string;
  onChanged: () => void;
};

export function ResetPasswordPage({ token, onChanged }: ResetPasswordPageProps) {
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ password?: string | undefined }>({});

  const change = useMutation({
    mutationFn: setNewPassword,
    onSuccess: (outcome) => {
      switch (outcome.kind) {
        case 'changed':
          onChanged();
          break;
        case 'invalid':
          setErrors(outcome.reasons);
          break;
        case 'link-not-found':
        case 'throttled':
          break;
      }
    },
  });

  const refusal = whyNotDone(
    change.isError,
    change.data?.kind === 'throttled' ? change.data : undefined,
  );

  function submit() {
    const found = { password: whyNotNewPassword(password) };
    setErrors(found);
    change.reset();
    if (found.password === undefined) {
      change.mutate({ token, password });
    }
  }

  // A newer link opened in the same tab changes only the fragment, so the page stays mounted.
  const isOver = change.data?.kind === 'link-not-found' && change.variables?.token === token;
  if (token === '' || isOver) {
    return (
      <AccessPage title="This link no longer works">
        <output>A link works once, for an hour, and only the newest one does.</output>
        <p>
          <Link to="/forgot-password">Get a new link</Link>
        </p>
      </AccessPage>
    );
  }

  return (
    <AccessPage title="Set a new password">
      <AccessForm errors={errors} refusal={refusal} onSubmit={submit}>
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          hint={PASSWORD_RULE}
          error={errors.password}
        />
        <Button type="submit" variant="primary" disabled={change.isPending}>
          Set the password
        </Button>
      </AccessForm>
      <p>You’ll be signed out on all your devices.</p>
    </AccessPage>
  );
}
