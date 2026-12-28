import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Form } from '../ui/form';
import { TextField } from '../ui/text-field';
import { whyNotEmail } from '../ui/words';
import { AccessPage } from './access-page';
import { requestResetLink } from './password-reset';
import { whyNotDone } from './words';

export function ForgotPasswordPage({ wayBack }: { wayBack: string | undefined }) {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ email?: string | undefined }>({});

  const request = useMutation({
    mutationFn: requestResetLink,
    onSuccess: (outcome) => {
      switch (outcome.kind) {
        case 'invalid':
          setErrors(outcome.reasons);
          break;
        case 'accepted':
        case 'throttled':
          break;
      }
    },
  });

  const refusal = whyNotDone(
    request.isError,
    request.data?.kind === 'throttled' ? request.data : undefined,
  );

  function submit() {
    const found = { email: whyNotEmail(email) };
    setErrors(found);
    request.reset();
    if (found.email === undefined) {
      request.mutate(email);
    }
  }

  if (request.data?.kind === 'accepted') {
    return (
      <AccessPage title="Check your email">
        <output>
          If {request.variables} has an account, a link to set a new password is on its way. It
          works for an hour.
        </output>
        <p>
          <Link to="/sign-in" search={{ redirect: wayBack }}>
            Back to sign in
          </Link>
        </p>
      </AccessPage>
    );
  }

  return (
    <AccessPage title="Forgot your password?">
      <p>We’ll email you a link to set a new one.</p>
      <Form errors={errors} refusal={refusal} onSubmit={submit}>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
        />
        <Button type="submit" disabled={request.isPending}>
          Send the link
        </Button>
      </Form>
      <p>
        <Link to="/sign-in" search={{ redirect: wayBack }}>
          Back to sign in
        </Link>
      </p>
    </AccessPage>
  );
}
