import { screen, waitFor } from '@testing-library/react';
import { expect, onTestFinished, test, vi } from 'vitest';
import { jonas, playMonolith } from '../test/monolith';
import { homePage, open, openTab, signIn } from '../test/open';

const seen = ['seen by Marta'];

function comeBackAMinuteLater() {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  window.dispatchEvent(new Event('visibilitychange'));
}

async function openWhereMartaWorks() {
  const session = playMonolith('signed-in');
  const tab = open('/');
  await homePage();
  tab.queryClient.setQueryData(seen, 'something');
  return { ...tab, session };
}

test.each([
  [
    'signs in',
    async () => {
      const { user } = open('/sign-in');
      await signIn(user);
    },
  ],
  [
    'registers',
    async () => {
      const { user } = open('/register');
      await user.type(await screen.findByLabelText('Name'), 'Jonas Weiß');
      await user.type(screen.getByLabelText('Email'), 'jonas@example.com');
      await user.type(screen.getByLabelText('Password'), 'plum-anchor{Enter}');
    },
  ],
])('when another user %s, the other tabs forget the previous one', async (_, enter) => {
  const { session, queryClient, address } = await openWhereMartaWorks();
  session.user = jonas;

  await enter();

  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: /Jonas Weiß/ })).toHaveLength(2);
  });
  expect(screen.queryByRole('button', { name: /Marta Müller/ })).not.toBeInTheDocument();
  expect(queryClient.getQueryData(seen)).toBeUndefined();
  expect(address()).toBe('/');
});

test('the same user signing in again loses nothing in the other tabs', async () => {
  const { session, queryClient } = await openWhereMartaWorks();
  const { user } = open('/sign-in');

  await signIn(user);

  await waitFor(() => {
    expect(session.received.filter((request) => request === 'profile')).toHaveLength(3);
  });
  await waitFor(() => {
    expect(queryClient.isFetching()).toBe(0);
  });
  expect(queryClient.getQueryData(seen)).toBe('something');
});

test('a tab that comes back to another user’s session forgets the previous one', async () => {
  const { session, queryClient } = await openWhereMartaWorks();
  session.user = jonas;

  comeBackAMinuteLater();

  expect(await screen.findByRole('button', { name: /Jonas Weiß/ })).toBeVisible();
  expect(queryClient.getQueryData(seen)).toBeUndefined();
});

test('a tab still opening for the previous user ends up with the new one', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.profileHeldUntil = answer.promise;
  open('/');
  await waitFor(() => {
    expect(session.received).toContain('profile');
  });
  session.user = jonas;
  session.profileHeldUntil = Promise.resolve();

  const { user } = open('/sign-in');
  await signIn(user);
  expect(await screen.findByRole('button', { name: /Jonas Weiß/ })).toBeVisible();
  answer.resolve();

  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: /Jonas Weiß/ })).toHaveLength(2);
  });
});

test('nothing the previous user was told or typed is left on the page', async () => {
  const { session, user } = await openWhereMartaWorks();
  session.signOut = 'unavailable';
  await user.click(screen.getByRole('button', { name: /Marta Müller/ }));
  await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
  expect(await screen.findByRole('alert')).toBeVisible();
  session.user = jonas;

  comeBackAMinuteLater();

  expect(await screen.findByRole('button', { name: /Jonas Weiß/ })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a tab on a page that needs no session stays there', async () => {
  const session = playMonolith('signed-out');
  const elsewhere = openTab('/register');
  await elsewhere.router.load();
  const { user } = open('/sign-in');

  await signIn(user);

  expect(await homePage()).toBeVisible();
  expect(elsewhere.address()).toBe('/register');
  expect(session.received.filter((request) => request === 'profile')).toHaveLength(1);
});
