import { screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, openTab, signIn, signInPage } from '../test/open';

const deadLinkPage = () => screen.findByRole('heading', { name: 'This link no longer works' });

test('the link sets a password, and the user signs in with it', async () => {
  const session = playMonolith('signed-out');
  const { user, address } = open('/reset-password#4c85');

  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');

  expect(await signInPage()).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Your password is changed. Sign in with the new one.',
  );
  expect(session.passwordResetBodies).toEqual([{ token: '4c85', password: 'plum-anchor' }]);
  expect(address()).not.toContain('4c85');
  await signIn(user);
  expect(await homePage()).toBeVisible();
});

test('a new password signs out the tabs of this browser', async () => {
  playMonolith('signed-in');
  const elsewhere = openTab('/');
  await elsewhere.router.load();
  const { user, queryClient } = open('/reset-password#4c85');

  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');

  await waitFor(() => {
    expect(elsewhere.address()).toBe('/sign-in');
  });
  expect(screen.getByRole('status')).toBeVisible();
  expect(queryClient.getQueryCache().getAll()).toEqual([]);
});

test('the password is announced as required', async () => {
  playMonolith('signed-out');
  open('/reset-password#4c85');

  expect(await screen.findByLabelText('New password')).toBeRequired();
});

test('a short password is not sent', async () => {
  const session = playMonolith('signed-out');
  const { user } = open('/reset-password#4c85');

  await user.type(await screen.findByLabelText('New password'), '1234567{Enter}');

  expect(screen.getByLabelText('New password')).toHaveAccessibleDescription(
    'Use at least 8 characters.',
  );
  expect(session.passwordResetBodies).toEqual([]);
});

test('a refused password leaves the link alive', async () => {
  const session = playMonolith('signed-out');
  session.passwordReset = 'leaked-password';
  const { user } = open('/reset-password#4c85');

  await user.type(await screen.findByLabelText('New password'), 'password1{Enter}');

  expect(
    await screen.findByText('This password has been leaked in a data breach, it must not be used.'),
  ).toBeVisible();
  session.passwordReset = 'accepted';
  await user.type(screen.getByLabelText('New password'), '-violet{Enter}');
  expect(await signInPage()).toBeVisible();
});

test('a link that is over offers a new one', async () => {
  const session = playMonolith('signed-out');
  session.passwordReset = 'link-not-found';
  const { user, address } = open('/reset-password#4c85');

  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');

  expect(await deadLinkPage()).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'Get a new link' }));
  expect(await screen.findByRole('button', { name: 'Send the link' })).toBeVisible();
  expect(address()).toBe('/forgot-password');
});

test('a newer link in the same tab starts with an empty password', async () => {
  const session = playMonolith('signed-out');
  const { user, router } = open('/reset-password#4c85');
  await user.type(await screen.findByLabelText('New password'), 'plum-anchor');

  await router.navigate({ to: '/reset-password', hash: '9e17' });

  await waitFor(() => {
    expect(screen.getByLabelText('New password')).toHaveValue('');
  });
  await user.type(screen.getByLabelText('New password'), 'violet-harbour{Enter}');
  expect(await signInPage()).toBeVisible();
  expect(session.passwordResetBodies).toEqual([{ token: '9e17', password: 'violet-harbour' }]);
});

test('a newer link in the same tab works after one that is over', async () => {
  const session = playMonolith('signed-out');
  session.passwordReset = 'link-not-found';
  const { user, router } = open('/reset-password#4c85');
  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');
  expect(await deadLinkPage()).toBeVisible();

  session.passwordReset = 'accepted';
  await router.navigate({ to: '/reset-password', hash: '9e17' });

  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');
  expect(await signInPage()).toBeVisible();
});

test('an address without the link’s secret offers a new link', async () => {
  playMonolith('signed-out');
  open('/reset-password');

  expect(await deadLinkPage()).toBeVisible();
});

test.each([
  ['throttled', 'Too many attempts. Try again in about an hour.'],
  ['unavailable', 'Workspace isn’t answering. Try again.'],
] as const)(
  'a new password that is %s is explained and can be sent again',
  async (answer, words) => {
    const session = playMonolith('signed-out');
    session.passwordReset = answer;
    const { user } = open('/reset-password#4c85');

    await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    session.passwordReset = 'accepted';
    await user.click(screen.getByRole('button', { name: 'Set the password' }));
    expect(await signInPage()).toBeVisible();
  },
);

test('sets the password once however often the button is pressed', async () => {
  const session = playMonolith('signed-out');
  const answer = Promise.withResolvers<void>();
  session.formsHeldUntil = answer.promise;
  const { user } = open('/reset-password#4c85');
  await user.type(await screen.findByLabelText('New password'), 'plum-anchor{Enter}');

  await user.click(screen.getByRole('button', { name: 'Set the password' }));
  answer.resolve();

  expect(await signInPage()).toBeVisible();
  expect(session.passwordResetBodies).toHaveLength(1);
});
