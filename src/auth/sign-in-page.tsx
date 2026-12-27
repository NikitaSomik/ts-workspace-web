import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Button } from '../ui/button';
import { Message } from '../ui/message';
import { TextField } from '../ui/text-field';
import { signIn, type SignInOutcome } from './session';
import styles from './sign-in-page.module.css';

const FULL_ADDRESS = /^\S+@\S+\.\S+$/;

type FieldErrors = { email: string | undefined; password: string | undefined };
const NO_ERRORS: FieldErrors = { email: undefined, password: undefined };

export function SignInPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState(NO_ERRORS);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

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
    const found: FieldErrors = {
      email: FULL_ADDRESS.test(email) ? undefined : 'Enter a full address, like name@company.com.',
      password: password === '' ? 'Enter your password.' : undefined,
    };
    setErrors(found);
    if (found.email !== undefined) {
      emailInput.current?.focus();
    } else if (found.password !== undefined) {
      passwordInput.current?.focus();
    } else {
      attempt.mutate({ email, password });
    }
  }

  return (
    <main className={styles['page']}>
      <div className={styles['brand']}>Workspace</div>
      <form
        className={styles['form']}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <h1>Sign in</h1>
        {refusal !== undefined && <Message>{refusal}</Message>}
        <TextField
          ref={emailInput}
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
        />
        <TextField
          ref={passwordInput}
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
        />
        <Button type="submit" variant="primary" disabled={attempt.isPending}>
          Sign in
        </Button>
      </form>
    </main>
  );
}

const UNAVAILABLE = 'Workspace isn’t answering. Try again.';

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
