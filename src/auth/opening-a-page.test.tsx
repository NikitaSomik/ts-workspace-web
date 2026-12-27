import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signInPage } from '../test/open';

test('shows it to a signed-in user, with their name', async () => {
  playMonolith('signed-in');
  open('/');

  expect(await homePage()).toBeVisible();
  expect(screen.getByRole('button', { name: /Marta Müller/ })).toBeVisible();
});

test('says that it is loading while the server is slow', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.profileHeldUntil = answer.promise;
  open('/');

  expect(await screen.findByText('Loading…', {}, { timeout: 3000 })).toBeVisible();
  answer.resolve();

  expect(await homePage()).toBeVisible();
});

test('refreshes an expired session unnoticed', async () => {
  const session = playMonolith('signed-in');
  session.access = 'expired';
  open('/');

  expect(await homePage()).toBeVisible();
});

test('sends a signed-out user to sign-in, with the way back', async () => {
  playMonolith('signed-out');
  const { address } = open('/?from=email');

  expect(await signInPage()).toBeVisible();
  expect(new URL(address(), 'http://localhost').searchParams.get('redirect')).toBe('/?from=email');
});

test('keeps the page when the server is down, and tries again on request', async () => {
  const session = playMonolith('signed-in');
  session.profile = 'unavailable';
  const { user } = open('/');

  expect(await screen.findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
    'Workspace isn’t answering.',
  );
  expect(document.title).toBe('This page didn’t open · Workspace');
  session.profile = 'served';
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await homePage()).toBeVisible();
}, 10_000);

test('says so when there is no such page', async () => {
  playMonolith('signed-in');
  open('/nothing-here');

  expect(await screen.findByRole('heading', { name: 'There’s no page here' })).toBeVisible();
});
