import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Form } from '../ui/form';
import { Notice } from '../ui/message';
import { TextField } from '../ui/text-field';
import { UNAVAILABLE, whyNotEmail } from '../ui/words';
import { AccessPage } from './access-page';
import { signIn, type SignInOutcome } from './session';

export const SIGN_IN_NOTICES = ['registered', 'password-changed'] as const;
export type SignInNotice = (typeof SIGN_IN_NOTICES)[number];

const NOTICE_WORDS: Record<SignInNotice, string> = {
  registered: 'Your account is ready. Sign in.',
  'password-changed': 'Your password is changed. Sign in with the new one.',
};

type SignInPageProps = {
  notice: SignInNotice | undefined;
  wayBack: string | undefined;
  /** What the email field starts with. */
  knownEmail: string;
  onSignedIn: () => void;
};

type Errors = { email?: string | undefined; password?: string | undefined };

export function SignInPage({ notice, wayBack, knownEmail, onSignedIn }: SignInPageProps) {
  const [email, setEmail] = useState(knownEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const attempt = useMutation({
    mutationFn: signIn,
    onSuccess: (outcome) => {
      if (outcome === 'signed-in') {
        onSignedIn();
      }
    },
  });
  const refusal = attempt.isError ? UNAVAILABLE : attempt.data && refusalOf(attempt.data);

  function submit() {
    const found: Errors = {
      email: whyNotEmail(email),
      password: password === '' ? 'Enter your password.' : undefined,
    };
    setErrors(found);
    if (found.email === undefined && found.password === undefined) {
      attempt.mutate({ email, password });
    }
  }

  return (
    <AccessPage title="Sign in">
      {notice !== undefined && <Notice>{NOTICE_WORDS[notice]}</Notice>}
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
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
        />
        <Button type="submit" disabled={attempt.isPending}>
          Sign in
        </Button>
      </Form>
      <p>
        <Link to="/forgot-password" search={{ redirect: wayBack }}>
          Forgot your password?
        </Link>
      </p>
      <p>
        New here?{' '}
        <Link to="/register" search={{ redirect: wayBack }} state>
          Create an account
        </Link>
      </p>
    </AccessPage>
  );
}

function refusalOf(outcome: SignInOutcome): string | undefined {
  switch (outcome) {
    case 'signed-in':
      return undefined;
    case 'wrong-credentials':
      return 'Wrong email or password.';
    case 'too-many-attempts':
      return 'Too many attempts. Wait a minute and try again.';
  }
}
