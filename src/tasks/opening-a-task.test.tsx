import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio, personal, taskOf } from '../test/played-workspaces';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;
const panel = () => screen.findByRole('region', { name: 'Task' });
const notHere = 'This task isn’t here, or you can’t see it';

test('a task opens beside the list, which keeps its filters', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({
    title: 'Fix the login',
    status: 'blocked',
    blockReason: 'Waiting for the keys',
    description: 'It fails in Safari.',
    dueDate: '2099-02-03',
    assigneeId: '8',
  });
  session.tasks = [login];
  const { user, address } = open(`${tasksAddress}?assignee=8`);

  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));

  const task = await panel();
  const title = await within(task).findByRole('heading', { name: 'Fix the login' });
  expect(title).toHaveFocus();
  expect(document.title).toBe('Fix the login · Workspace');
  expect(address()).toBe(`${tasksAddress}/${login.id}?assignee=8`);
  for (const text of [
    'Blocked',
    'Waiting for the keys',
    'It fails in Safari.',
    'Jonas Weiß',
    'Feb 3, 2099',
  ]) {
    expect(within(task).getByText(text)).toBeVisible();
  }
  expect(screen.getByRole('link', { name: 'Fix the login' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('a task with nothing filled in says so, and a cancelled one says why', async () => {
  const session = playMonolith('signed-in');
  const fax = taskOf({
    title: 'Buy a fax',
    status: 'cancelled',
    cancellationReason: 'It is 2026',
  });
  session.tasks = [fax];
  open(`${tasksAddress}/${fax.id}`);

  const task = await panel();
  expect(await within(task).findByText('It is 2026')).toBeVisible();
  expect(within(task).getByRole('heading', { name: 'Why it was cancelled' })).toBeVisible();
  for (const text of ['No description', 'No one yet', 'No date']) {
    expect(within(task).getByText(text)).toBeVisible();
  }
});

test.each(['Escape', 'the button'])('%s closes the task and leads back to its row', async (way) => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user, address } = open(`${tasksAddress}?search=login`);
  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));
  await screen.findByRole('heading', { name: 'Fix the login' });

  if (way === 'Escape') {
    await user.keyboard('{Escape}');
  } else {
    await user.click(screen.getByRole('link', { name: 'Close task' }));
  }

  await waitFor(() => {
    expect(screen.getByRole('link', { name: 'Fix the login' })).toHaveFocus();
  });
  expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
  expect(address()).toBe(`${tasksAddress}?search=login`);
  expect(document.title).toBe('Tasks · Workspace');
});

test('a closed task that is not in the list leads to the list’s heading', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  const { user } = open(`${tasksAddress}/${login.id}?search=camera`);
  await screen.findByRole('heading', { name: 'Fix the login' });
  await screen.findByText('No tasks match');

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Tasks' })).toHaveFocus();
  });
});

test('another task takes the place of the open one', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' }), taskOf({ title: 'Write the notes' })];
  const { user } = open(tasksAddress);
  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));
  await screen.findByRole('heading', { name: 'Fix the login' });

  await user.click(screen.getByRole('link', { name: 'Write the notes' }));

  expect(await screen.findByRole('heading', { name: 'Write the notes' })).toHaveFocus();
  expect(document.title).toBe('Write the notes · Workspace');
  expect(screen.queryByRole('heading', { name: 'Fix the login' })).not.toBeInTheDocument();
});

test('“My tasks” closes the open task and keeps the focus and the tab’s title', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user } = open(tasksAddress);
  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));
  await screen.findByRole('heading', { name: 'Fix the login' });

  await user.click(screen.getByRole('link', { name: 'My tasks' }));

  expect(await screen.findByText('Nothing is assigned to you')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'My tasks' })).toHaveFocus();
  expect(document.title).toBe('My tasks · Workspace');
});

test.each([
  ['a missing task', '01a2b71b-2049-75e8-b876-999999999999'],
  ['a task of another workspace', undefined],
])('%s is not here, and the list stays', async (_, missingId) => {
  const session = playMonolith('signed-in');
  const elsewhere = taskOf({ title: 'Pay the rent', workspaceId: personal.id });
  session.tasks = [elsewhere, taskOf({ title: 'Fix the login' })];
  open(`${tasksAddress}/${missingId ?? elsewhere.id}`);

  expect(await screen.findByRole('heading', { name: notHere })).toBeVisible();
  expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(screen.queryByText('Pay the rent')).not.toBeInTheDocument();
});

test('a task that does not load is asked for again', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  session.taskAnswer = 'unavailable';
  const { user } = open(`${tasksAddress}/${login.id}`);
  const task = await panel();

  expect(within(task).getByText('Loading…')).toBeVisible();
  const again = await within(task).findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(within(task).getByRole('heading', { name: 'This task didn’t open' })).toHaveFocus();
  session.taskAnswer = 'served';
  await user.click(again);

  expect(await within(task).findByRole('heading', { name: 'Fix the login' })).toBeVisible();
}, 10_000);

test('a task that opens late leaves the focus where the user has gone', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  const { user } = open(`${tasksAddress}/${login.id}`);
  await panel();

  await user.type(screen.getByRole('searchbox'), 'cam');
  answer.resolve();

  expect(await screen.findByRole('heading', { name: 'Fix the login' })).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveFocus();
});

test('Escape closes a task that is still loading', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user, address } = open(tasksAddress);
  const row = await screen.findByRole('link', { name: 'Fix the login' });
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  await user.click(row);
  expect(await within(await panel()).findByText('Loading…')).toBeVisible();

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
  answer.resolve();
});

test('Escape closes a task after a press on its text', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login', description: 'It fails in Safari.' });
  session.tasks = [login];
  const { user, address } = open(`${tasksAddress}/${login.id}`);
  await user.click(await screen.findByText('It fails in Safari.'));

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
});

test('another filter leaves the open task, the focus and the tab’s title alone', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login', assigneeId: '7' });
  session.tasks = [login];
  const { user, address } = open(`${tasksAddress}/${login.id}?assignee=me`);
  await screen.findByRole('heading', { name: 'Fix the login' });
  const filters = screen.getByRole('main').querySelector('search')?.parentElement;
  const assignee = within(filters ?? document.body).getByRole('combobox', { name: 'Assignee' });
  await within(assignee).findByRole('option', { name: 'Jonas Weiß' });

  await user.selectOptions(assignee, 'Jonas Weiß');

  expect(await screen.findByText('No tasks match')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}/${login.id}?assignee=8`);
  expect(screen.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Fix the login' })).toBeVisible();
  expect(assignee).toHaveFocus();
  expect(document.title).toBe('Fix the login · Workspace');

  await user.click(screen.getByRole('link', { name: 'Close task' }));
  await waitFor(() => {
    expect(document.title).toBe('Tasks · Workspace');
  });
});

test('a task opened again takes the focus to its title', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user } = open(tasksAddress);
  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));
  await screen.findByRole('heading', { name: 'Fix the login' });
  await user.keyboard('{Escape}');
  await waitFor(() => {
    expect(screen.getByRole('link', { name: 'Fix the login' })).toHaveFocus();
  });

  await user.keyboard('{Enter}');

  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Fix the login' })).toHaveFocus();
  });
});
