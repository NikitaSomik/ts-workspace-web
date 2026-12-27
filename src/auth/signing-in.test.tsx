import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { expect, onTestFinished, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signIn } from '../test/open';

test('opens the workspaces', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/sign-in');

  await signIn(user);

  expect(await homePage()).toBeVisible();
  expect(session.signInBodies).toEqual([{ email: 'marta@example.com', password: 'correct-horse' }]);
});

test('leads back to the page asked for', async () => {
  playMonolith('signed-out');
  const { user, address } = open('/sign-in?redirect=%2F%3Ffrom%3Demail');

  await signIn(user);

  expect(await homePage()).toBeVisible();
  expect(address()).toBe('/?from=email');
});

test('ignores a way back to another site', async () => {
  playMonolith('signed-out');
  const { user, address } = open('/sign-in?redirect=https%3A%2F%2Fevil.example%2F');

  await signIn(user);

  expect(await homePage()).toBeVisible();
  expect(address()).toBe('/');
});

test.each([
  ['wrong-credentials', 'Wrong email or password.'],
  ['throttled', 'Too many attempts. Wait a minute and try again.'],
  ['unavailable', 'Workspace isn’t answering. Try again.'],
  ['unreachable', 'Workspace isn’t answering. Try again.'],
] as const)('explains a sign-in that is %s and allows another', async (outcome, message) => {
  const session = playMonolith('signed-out');
  session.signIn = outcome;
  const { user } = open('/sign-in');

  await signIn(user);

  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  session.signIn = 'accepted';
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await homePage()).toBeVisible();
});

test('asks for what is missing without asking the server', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/sign-in');

  await user.type(await screen.findByLabelText('Email'), 'marta@');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));

  const email = screen.getByLabelText('Email');
  expect(email).toHaveAccessibleDescription('Enter a full address, like name@company.com.');
  expect(email).toHaveFocus();
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
  expect(session.received).not.toContain('login');
});

test('sends one request however often the button is pressed', async () => {
  const session = playMonolith('signed-out');
  session.signIn = 'wrong-credentials';
  const answer = Promise.withResolvers<void>();
  session.signInHeldUntil = answer.promise;
  const { user } = open('/sign-in');
  await signIn(user);
  const button = screen.getByRole('button', { name: 'Sign in' });
  await waitFor(() => {
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  await user.click(button);
  await user.type(screen.getByLabelText('Password'), '{Enter}');
  answer.resolve();

  expect(await screen.findByRole('alert')).toBeVisible();
  expect(session.signInBodies).toHaveLength(1);
});

test('says so at once when the device is offline', async () => {
  const session = playMonolith('signed-out');
  session.signIn = 'unreachable';
  const { user } = open('/sign-in');
  onlineManager.setOnline(false);
  onTestFinished(() => {
    onlineManager.setOnline(true);
  });

  await signIn(user);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Workspace isn’t answering. Try again.',
  );
});
