import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signInPage } from '../test/open';

async function register(user: UserEvent, password = 'plum-anchor') {
  await user.type(await screen.findByLabelText('Name'), 'Marta Müller');
  await user.type(screen.getByLabelText('Email'), 'marta@example.com');
  await user.type(screen.getByLabelText('Password'), `${password}{Enter}`);
}

test('a new user is signed in and sees the page they asked for', async () => {
  const session = playMonolith('signed-out');
  const { user, address } = open('/?from=email');
  await user.click(await screen.findByRole('link', { name: 'Create an account' }));

  await register(user);

  expect(await homePage()).toBeVisible();
  expect(address()).toBe('/?from=email');
  expect(session.registrationBodies).toEqual([
    { name: 'Marta Müller', email: 'marta@example.com', password: 'plum-anchor' },
  ]);
  expect(session.signInBodies).toEqual([{ email: 'marta@example.com', password: 'plum-anchor' }]);
});

test.each(['throttled', 'unreachable'] as const)(
  'a new user whose sign-in is %s signs in by hand and keeps the way back',
  async (signIn) => {
    const session = playMonolith('signed-out');
    session.signIn = signIn;
    const { user, address } = open('/register?redirect=%2F%3Ffrom%3Demail');

    await register(user);

    expect(await signInPage()).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Your account is ready. Sign in.');
    expect(new URL(address(), 'http://localhost').searchParams.get('redirect')).toBe(
      '/?from=email',
    );
  },
);

test('what is missing is asked for without asking the server', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/register');

  await user.type(await screen.findByLabelText('Name'), '  ');
  await user.type(screen.getByLabelText('Email'), 'marta@');
  await user.type(screen.getByLabelText('Password'), '1234567{Enter}');

  const name = screen.getByLabelText('Name');
  expect(name).toHaveAccessibleDescription('Enter your name.');
  expect(name).toHaveFocus();
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter a full address, like name@company.com.',
  );
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
    'Use at least 8 characters.',
  );
  expect(session.registrationBodies).toEqual([]);
});

test('a taken email leads to sign-in with the way back', async () => {
  const session = playMonolith('signed-out');
  session.registration = 'email-taken';
  const { user, address } = open('/register?redirect=%2F%3Ffrom%3Demail');

  await register(user);

  expect(await screen.findByText(/This email already has an account\./)).toBeVisible();
  expect(screen.getByLabelText('Email')).toHaveFocus();
  await user.click(screen.getByRole('link', { name: 'Sign in with it' }));
  expect(await signInPage()).toBeVisible();
  expect(address()).toContain('redirect=');
});

test('a password the server refuses is explained at its field, and another is accepted', async () => {
  const session = playMonolith('signed-out');
  session.registration = 'leaked-password';
  const { user } = open('/register');

  await register(user);

  const password = screen.getByLabelText('Password');
  await expect
    .poll(() => password)
    .toHaveAccessibleDescription(
      'This password has been leaked in a data breach, it must not be used.',
    );
  expect(password).toHaveFocus();
  session.registration = 'accepted';
  await user.type(password, '-violet{Enter}');
  expect(await homePage()).toBeVisible();
});

test.each([
  ['throttled', 'Too many attempts. Try again in about an hour.'],
  ['unavailable', 'Workspace isn’t answering. Try again.'],
  ['unreachable', 'Workspace isn’t answering. Try again.'],
] as const)('a registration that is %s is explained and keeps the form', async (answer, words) => {
  const session = playMonolith('signed-out');
  session.registration = answer;
  const { user } = open('/register');

  await register(user);

  expect(await screen.findByRole('alert')).toHaveTextContent(words);
  expect(screen.getByLabelText('Name')).toHaveValue('Marta Müller');
  expect(screen.getByLabelText('Email')).toHaveValue('marta@example.com');
  expect(screen.getByLabelText('Password')).toHaveValue('plum-anchor');
});

test('registers once however often the button is pressed, the next page still opening', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/register');
  const answer = Promise.withResolvers<void>();
  session.formsHeldUntil = answer.promise;
  const profile = Promise.withResolvers<void>();
  session.profileHeldUntil = profile.promise;
  await register(user);
  const button = screen.getByRole('button', { name: 'Create account' });

  await user.click(button);
  answer.resolve();
  await waitFor(() => {
    expect(session.received).toContain('profile');
  });
  await user.click(button);
  profile.resolve();

  expect(await homePage()).toBeVisible();
  expect(session.registrationBodies).toHaveLength(1);
});
