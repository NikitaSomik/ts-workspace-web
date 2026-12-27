import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signIn, signInPage } from '../test/open';

const sentPage = () => screen.findByRole('heading', { name: 'Check your email' });

test('a link is asked for from sign-in, and the answer does not tell who has an account', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/sign-in');
  await user.click(await screen.findByRole('link', { name: 'Forgot your password?' }));
  await screen.findByRole('heading', { name: 'Forgot your password?' });

  await user.type(await screen.findByLabelText('Email'), 'marta@example.com{Enter}');

  expect(await sentPage()).toBeVisible();
  expect(
    screen.getByText(
      'If marta@example.com has an account, a link to set a new password is on its way. It works for an hour.',
    ),
  ).toBeVisible();
  expect(session.resetLinkBodies).toEqual([{ email: 'marta@example.com' }]);
});

test('an incomplete address is not sent', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/forgot-password');

  await user.type(await screen.findByLabelText('Email'), 'marta@{Enter}');

  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter a full address, like name@company.com.',
  );
  expect(session.resetLinkBodies).toEqual([]);
});

test('an address the server refuses is explained at the field', async () => {
  const session = playMonolith('signed-out');
  session.resetLink = 'invalid-email';
  const { user } = open('/forgot-password');

  await user.type(await screen.findByLabelText('Email'), 'm@rta@example.com{Enter}');

  expect(await screen.findByText('This value is not a valid email address.')).toBeVisible();
  expect(screen.getByLabelText('Email')).toBeInvalid();
});

test.each([
  ['throttled', 'Too many attempts. Try again in about an hour.'],
  ['unreachable', 'Workspace isn’t answering. Try again.'],
] as const)('a request that is %s is explained, and another is sent', async (answer, words) => {
  const session = playMonolith('signed-out');
  session.resetLink = answer;
  const { user } = open('/forgot-password');

  await user.type(await screen.findByLabelText('Email'), 'marta@example.com{Enter}');

  expect(await screen.findByRole('alert')).toHaveTextContent(words);
  session.resetLink = 'accepted';
  await user.click(screen.getByRole('button', { name: 'Send the link' }));
  expect(await sentPage()).toBeVisible();
});

test('the way back survives a visit to the page and a return to sign-in', async () => {
  playMonolith('signed-out');
  const { user, address } = open('/sign-in?redirect=%2F%3Ffrom%3Demail');
  await user.click(await screen.findByRole('link', { name: 'Forgot your password?' }));
  await user.click(await screen.findByRole('link', { name: 'Back to sign in' }));
  await signInPage();

  await signIn(user);

  await homePage();
  expect(address()).toBe('/?from=email');
});

test('asks once however often the button is pressed, and names the address asked for', async () => {
  const session = playMonolith('signed-out');
  const answer = Promise.withResolvers<void>();
  session.formsHeldUntil = answer.promise;
  const { user } = open('/forgot-password');
  const email = await screen.findByLabelText('Email');
  await user.type(email, 'marta@example.com{Enter}');

  await user.click(screen.getByRole('button', { name: 'Send the link' }));
  await user.type(email, '.ua');
  answer.resolve();

  expect(await sentPage()).toBeVisible();
  expect(screen.getByText(/^If marta@example\.com has an account/)).toBeVisible();
  expect(session.resetLinkBodies).toHaveLength(1);
});
