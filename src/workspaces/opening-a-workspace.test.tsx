import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { jonas, playMonolith } from '../test/monolith';
import { homePage, open } from '../test/open';
import { harborStudio, personal, workspaceOf } from '../test/played-workspaces';

const tasksPage = () => screen.findByRole('heading', { name: 'Tasks', level: 1 });
const tasksOf = ({ id }: { id: string }) => `/workspaces/${id}/tasks`;

test('several workspaces are listed, and one opens its tasks', async () => {
  playMonolith('signed-in');
  const { user, address } = open('/');
  await homePage();

  await user.click(await screen.findByRole('link', { name: 'Personal' }));

  expect(await tasksPage()).toBeVisible();
  expect(address()).toBe(tasksOf(personal));
});

test('the only workspace opens at once', async () => {
  const session = playMonolith('signed-in');
  session.workspaces = [personal];
  const { address } = open('/');

  expect(await tasksPage()).toBeVisible();
  expect(address()).toBe(tasksOf(personal));
});

test('a user of no workspace is told so', async () => {
  const session = playMonolith('signed-in');
  session.workspaces = [];
  open('/');

  expect(await screen.findByText('You’re not in a workspace yet.')).toBeVisible();
});

test('an address cut after the workspace leads to its tasks', async () => {
  playMonolith('signed-in');
  const { address } = open(`/workspaces/${harborStudio.id}`);

  expect(await tasksPage()).toBeVisible();
  expect(address()).toBe(tasksOf(harborStudio));
});

test('the menu switches to another workspace', async () => {
  playMonolith('signed-in');
  const { user, address } = open(tasksOf(harborStudio));
  await tasksPage();

  await user.click(screen.getByRole('button', { name: 'Harbor Studio' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Personal' }));

  expect(await screen.findByRole('button', { name: 'Personal' })).toBeVisible();
  expect(address()).toBe(tasksOf(personal));
});

test('the only workspace has a name and no menu', async () => {
  const session = playMonolith('signed-in');
  session.workspaces = [personal];
  open(tasksOf(personal));
  await tasksPage();

  expect(within(screen.getByRole('banner')).getByText('Personal')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Personal' })).not.toBeInTheDocument();
});

test('a workspace out of reach is not told from a missing one', async () => {
  playMonolith('signed-in');
  const { user } = open(tasksOf(workspaceOf(9, 'Elsewhere')));

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'Go to your workspaces' }));
  expect(await homePage()).toBeVisible();
});

test('a workspace joined after the list was loaded opens', async () => {
  const session = playMonolith('signed-in');
  const { router } = open('/');
  await homePage();
  const joined = workspaceOf(3, 'Northwind');
  session.workspaces = [...session.workspaces, joined];

  await router.navigate({ href: tasksOf(joined) });

  expect(await tasksPage()).toBeVisible();
});

test('a failure is told, and trying again opens the page', async () => {
  const session = playMonolith('signed-in');
  session.answers = 'unavailable';
  const { user } = open('/');

  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  session.answers = 'served';
  await user.click(again);

  expect(await homePage()).toBeVisible();
}, 10_000);

test('a page of the previous user is closed when another one has signed in', async () => {
  const session = playMonolith('signed-in');
  const { queryClient } = open(tasksOf(harborStudio));
  await tasksPage();
  session.user = jonas;
  session.workspaces = [personal];

  await queryClient.invalidateQueries({ queryKey: ['profile'] });

  await waitFor(() => {
    expect(screen.queryByText('Harbor Studio')).not.toBeInTheDocument();
  });
  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});
