import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, openTab, signInPage } from '../test/open';

async function chooseSignOut(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: /Marta Müller/ }));
  await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
}

test('leads to sign-in and forgets what the user saw', async () => {
  const session = playMonolith('signed-in');
  const { user, address, queryClient } = open('/');

  await chooseSignOut(user);

  expect(await signInPage()).toBeVisible();
  expect(address()).toBe('/sign-in');
  expect(session.received).toContain('logout');
  await waitFor(() => {
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });
});

test('signs out the other tabs', async () => {
  playMonolith('signed-in');
  const here = open('/');
  await homePage();
  const elsewhere = openTab('/');
  await elsewhere.router.load();

  await chooseSignOut(here.user);

  await waitFor(() => {
    expect(elsewhere.address()).toBe('/sign-in');
  });
});

test('keeps the user signed in when the server refuses, and says so', async () => {
  const session = playMonolith('signed-in');
  session.signOut = 'unavailable';
  const { user } = open('/');

  await chooseSignOut(user);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You’re still signed in: Workspace isn’t answering. Try again.',
  );
  expect(await homePage()).toBeVisible();
});
