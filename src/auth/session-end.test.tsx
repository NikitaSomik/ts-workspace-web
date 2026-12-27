import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signInPage } from '../test/open';

test('sends the user to sign-in with the way back when a request finds it', async () => {
  const session = playMonolith('signed-in');
  const { address, queryClient } = open('/?from=email');
  await homePage();
  session.access = 'expired';
  session.refresh = 'expired';

  await queryClient.invalidateQueries();

  expect(await signInPage()).toBeVisible();
  expect(address()).toContain('redirect=');
  expect(queryClient.getQueryCache().getAll()).toEqual([]);
});

test('keeps the page when the session only could not be refreshed', async () => {
  const session = playMonolith('signed-in');
  const { queryClient } = open('/');
  await homePage();
  session.access = 'expired';
  session.refresh = 'unavailable';

  await queryClient.refetchQueries();

  expect(await homePage()).toBeVisible();
}, 10_000);
