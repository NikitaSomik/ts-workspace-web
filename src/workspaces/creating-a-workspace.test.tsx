import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open } from '../test/open';
import { harborStudio, personal } from '../test/played-workspaces';

const tasksOf = ({ id }: { id: string }) => `/workspaces/${id}/tasks`;
const formPage = () => screen.findByRole('heading', { name: 'New workspace', level: 1 });
const nameField = () => screen.findByRole('textbox', { name: 'Name' });
const UNAVAILABLE = 'Workspace isn’t answering. Try again.';
const OVER_THE_PLAN =
  'The Free plan includes one team workspace. To create another, move your team workspace to a paid plan.';

test('a workspace is created from the menu, and its tasks open', async () => {
  const session = playMonolith('signed-in');
  const { user, address, router } = open(tasksOf(harborStudio));
  await screen.findByRole('heading', { name: 'Tasks', level: 1 });

  await user.click(screen.getByRole('button', { name: 'Harbor Studio' }));
  await user.click(await screen.findByRole('menuitem', { name: 'New workspace' }));
  await formPage();
  expect(address()).toBe('/workspaces/new');
  expect(await nameField()).toHaveFocus();
  await user.type(await nameField(), '  Mobile team  {Enter}');

  expect(await screen.findByRole('button', { name: 'Mobile team' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Tasks', level: 1 })).toHaveFocus();
  const created = session.workspaces.at(-1);
  expect(address()).toBe(tasksOf({ id: created?.id ?? '' }));
  expect(session.creations).toEqual(['Mobile team']);

  router.history.back();
  await waitFor(() => {
    expect(address()).toBe(tasksOf(harborStudio));
  });
});

test('the only workspace has a menu, which leads to a new one', async () => {
  const session = playMonolith('signed-in');
  session.workspaces = [personal];
  const { user } = open(tasksOf(personal));
  await screen.findByRole('heading', { name: 'Tasks', level: 1 });

  await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Personal' }));

  expect(await screen.findByRole('menuitem', { name: 'Personal' })).toBeVisible();
  await user.click(screen.getByRole('menuitem', { name: 'New workspace' }));
  expect(await formPage()).toBeVisible();
});

test('the list of workspaces leads to a new one', async () => {
  playMonolith('signed-in');
  const { user } = open('/');
  await homePage();

  await user.click(screen.getByRole('link', { name: 'New workspace' }));

  expect(await formPage()).toBeVisible();
});

test('a user of no workspace is offered to create one', async () => {
  const session = playMonolith('signed-in');
  session.workspaces = [];
  const { user } = open('/');
  await screen.findByText('You’re not in a workspace yet.');

  await user.click(screen.getByRole('link', { name: 'New workspace' }));
  await user.type(await nameField(), 'Mobile team{Enter}');

  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
  expect(within(screen.getByRole('banner')).getByText('Mobile team')).toBeVisible();
});

test.each([
  ['an empty name', '   ', 'Enter a name.'],
  ['a name too long', 'é'.repeat(101), 'Use 100 characters at most.'],
])('%s is refused before it is sent', async (_, name, reason) => {
  const session = playMonolith('signed-in');
  const { user } = open('/workspaces/new');
  await user.type(await nameField(), `${name}{Enter}`);

  expect(await screen.findByText(reason)).toBeVisible();
  expect(await nameField()).toHaveFocus();
  expect(await nameField()).toHaveAccessibleDescription(reason);
  expect(session.creations).toEqual([]);
});

test('a name of 100 characters with diacritics is sent', async () => {
  const session = playMonolith('signed-in');
  const { user } = open('/workspaces/new');
  await user.type(await nameField(), `${'é'.repeat(100)}{Enter}`);

  await screen.findByRole('heading', { name: 'Tasks', level: 1 });
  expect(session.creations).toEqual(['é'.repeat(100)]);
});

test('a name the monolith refuses says why, and stays to be corrected', async () => {
  const session = playMonolith('signed-in');
  session.refusedName = 'This value should not be blank.';
  const { user } = open('/workspaces/new');

  await user.type(await nameField(), 'Mobile team{Enter}');

  expect(await screen.findByText('This value should not be blank.')).toBeVisible();
  expect(await nameField()).toHaveValue('Mobile team');
  expect(await nameField()).toHaveFocus();
});

test('a workspace over the plan is explained, and the name stays', async () => {
  const session = playMonolith('signed-in');
  session.creationAnswer = 'over-the-plan';
  const { user, address } = open('/workspaces/new');

  await user.type(await nameField(), 'Mobile team{Enter}');

  expect(await screen.findByRole('alert')).toHaveTextContent(OVER_THE_PLAN);
  expect(await nameField()).toHaveValue('Mobile team');
  expect(address()).toBe('/workspaces/new');
});

test.each(['unreachable', 'unavailable'] as const)(
  'a workspace that is not answered (%s) keeps the name, to be sent again',
  async (failure) => {
    const session = playMonolith('signed-in');
    session.creationAnswer = failure;
    const { user } = open('/workspaces/new');
    await user.type(await nameField(), 'Mobile team{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
    expect(await nameField()).toHaveValue('Mobile team');

    session.creationAnswer = 'served';
    await user.click(screen.getByRole('button', { name: 'Create workspace' }));

    expect(await screen.findByRole('button', { name: 'Mobile team' })).toBeVisible();
  },
);

test('a workspace being created is sent once', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.creationHeldUntil = answer.promise;
  const { user } = open('/workspaces/new');

  await user.type(await nameField(), 'Mobile team{Enter}{Enter}');

  expect(screen.getByRole('button', { name: 'Create workspace' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  answer.resolve();
  expect(await screen.findByRole('button', { name: 'Mobile team' })).toBeVisible();
  expect(session.creations).toEqual(['Mobile team']);
});

test('a typed name is given up with a button, back where the user was', async () => {
  const session = playMonolith('signed-in');
  const { user, address } = open(tasksOf(harborStudio));
  await user.click(await screen.findByRole('button', { name: 'Harbor Studio' }));
  await user.click(await screen.findByRole('menuitem', { name: 'New workspace' }));
  await user.type(await nameField(), 'Mobile team');

  await user.click(screen.getByRole('button', { name: 'Cancel' }));

  await waitFor(() => {
    expect(address()).toBe(tasksOf(harborStudio));
  });
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(session.creations).toEqual([]);
});

test('the form opened by its address is given up to the first page', async () => {
  playMonolith('signed-in');
  const { user, address } = open('/workspaces/new');

  await user.click(await screen.findByRole('button', { name: 'Cancel' }));

  await homePage();
  expect(address()).toBe('/');
});
