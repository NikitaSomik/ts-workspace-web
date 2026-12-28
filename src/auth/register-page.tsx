import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { Button } from '#components/ui/button';
import { Form } from '../ui/form';
import { TextField } from '../ui/text-field';
import { whyNotEmail } from '../ui/words';
import { AccessPage } from './access-page';
import { registerAndSignIn } from './registration';
import { PASSWORD_RULE, whyNotDone, whyNotNewPassword } from './words';

type RegisterPageProps = {
  wayBack: string | undefined;
  /** What the email field starts with. */
  knownEmail: string;
  onSignedIn: () => void;
  onRegistered: (email: string) => void;
};

type Errors = { name?: ReactNode; email?: ReactNode; password?: ReactNode };

export function RegisterPage({ wayBack, knownEmail, onSignedIn, onRegistered }: RegisterPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(knownEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  const attempt = useMutation({
    mutationFn: registerAndSignIn,
    onSuccess: (outcome, { email: attemptedEmail }) => {
      switch (outcome.kind) {
        case 'signed-in':
          onSignedIn();
          break;
        case 'registered':
          onRegistered(attemptedEmail);
          break;
        case 'email-taken':
          setErrors({
            email: (
              <>
                This email already has an account.{' '}
                <Link
                  to="/sign-in"
                  search={{ redirect: wayBack }}
                  state={{ email: attemptedEmail }}
                >
                  Sign in with it
                </Link>
              </>
            ),
          });
          break;
        case 'invalid':
          setErrors(outcome.reasons);
          break;
        case 'throttled':
          break;
      }
    },
  });

  // The page that follows still has to open, and the form is there until it does.
  const isRegistered = attempt.data?.kind === 'signed-in' || attempt.data?.kind === 'registered';
  const refusal = whyNotDone(
    attempt.isError,
    attempt.data?.kind === 'throttled' ? attempt.data : undefined,
  );

  function submit() {
    const found = {
      name: name.trim() === '' ? 'Enter your name.' : undefined,
      email: whyNotEmail(email),
      password: whyNotNewPassword(password),
    };
    setErrors(found);
    attempt.reset();
    if (Object.values(found).every((reason) => reason === undefined)) {
      attempt.mutate({ name, email, password });
    }
  }

  return (
    <AccessPage title="Create an account">
      <Form errors={errors} refusal={refusal} onSubmit={submit}>
        <TextField
          label="Name"
          name="name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={setName}
          error={errors.name}
        />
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
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          hint={PASSWORD_RULE}
          error={errors.password}
        />
        <Button type="submit" disabled={attempt.isPending || isRegistered}>
          Create account
        </Button>
      </Form>
      <p>
        Already have an account?{' '}
        <Link to="/sign-in" search={{ redirect: wayBack }} state>
          Sign in
        </Link>
      </p>
    </AccessPage>
  );
}
