import { screen, within } from '@testing-library/react';
import { expect, onTestFinished, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { entryOf, harborStudio, taskOf } from '../test/played-workspaces';
import { whenInWords } from './task-history-section';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;
const history = () => screen.findByRole('region', { name: 'History' });
const lines = (region: HTMLElement) =>
  within(region)
    .queryAllByRole('listitem')
    .map((item) => item.textContent.replaceAll(/\s+/g, ' ').trim());

function now(moment: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(moment) });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

test('the history says who did what to the task and when, the latest first', async () => {
  now('2026-12-27T12:00:00');
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in', status: 'blocked', assigneeId: '7' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [
    entryOf(task.id, { action: 'created', actorId: '8', at: '2026-12-18T10:00:00+00:00' }),
    entryOf(task.id, {
      actorId: '8',
      at: '2026-12-19T10:00:00+00:00',
      changes: { old: { assignee_id: null }, new: { assignee_id: 7 } },
    }),
    entryOf(task.id, {
      at: '2026-12-20T10:00:00+00:00',
      changes: { old: { status: 'todo' }, new: { status: 'in_progress' } },
    }),
    entryOf(task.id, {
      actorId: '9',
      at: '2026-12-21T10:00:00+00:00',
      changes: { old: { title: 'Fix the login' }, new: { title: 'Fix the sign-in' } },
    }),
    entryOf(task.id, {
      at: '2026-12-22T10:00:00+00:00',
      changes: { old: { status: 'in_progress' }, new: { status: 'blocked' } },
    }),
    entryOf(task.id, {
      at: '2026-12-22T10:00:00+00:00',
      changes: { old: { block_reason: null }, new: { block_reason: 'Waiting for access' } },
    }),
  ]);

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  await within(region).findAllByRole('listitem');
  expect(lines(region)).toEqual([
    'You blocked the task Dec 22',
    'Someone who left changed the title to “Fix the sign-in” Dec 21',
    'You started the task Dec 20',
    'Jonas Weiß assigned it to you Dec 19',
    'Jonas Weiß created the task Dec 18',
  ]);
});

test('each change of a task is told as what was done', async () => {
  now('2026-12-27T12:00:00');
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in', status: 'cancelled' });
  session.tasks = [task];
  const by = (
    actorId: string | null,
    changes: NonNullable<Parameters<typeof entryOf>[1]['changes']>,
  ) => entryOf(task.id, { actorId, at: '2026-12-20T10:00:00+00:00', changes });
  session.auditLogs.set(
    task.id,
    [
      by('8', { old: { status: 'in_progress' }, new: { status: 'in_review' } }),
      by('7', { old: { status: 'in_review' }, new: { status: 'in_progress' } }),
      by('8', { old: { status: 'in_progress' }, new: { status: 'blocked' } }),
      by('8', { old: { status: 'blocked' }, new: { status: 'in_progress' } }),
      by('8', { old: { status: 'in_review' }, new: { status: 'completed' } }),
      by('7', { old: { description: null }, new: { description: 'Ask Jonas for the keys' } }),
      by('7', { old: { description: 'Ask Jonas for the keys' }, new: { description: null } }),
      by('7', { old: { due_date: null }, new: { due_date: '2026-12-31' } }),
      by('7', { old: { due_date: '2026-12-31' }, new: { due_date: null } }),
      by('8', { old: { assignee_id: null }, new: { assignee_id: 8 } }),
      by('7', { old: { assignee_id: 8 }, new: { assignee_id: null } }),
      by('7', { old: { assignee_id: null }, new: { assignee_id: 8 } }),
      by(null, { old: { status: 'todo' }, new: { status: 'cancelled' } }),
      by('7', { old: { cancellation_reason: null }, new: { cancellation_reason: 'Outdated' } }),
    ].toReversed(),
  );

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  await within(region).findAllByRole('listitem');
  expect(lines(region)).toEqual([
    'Jonas Weiß submitted it for review Dec 20',
    'You requested changes Dec 20',
    'Jonas Weiß blocked the task Dec 20',
    'Jonas Weiß unblocked the task Dec 20',
    'Jonas Weiß completed the task Dec 20',
    'You changed the description Dec 20',
    'You removed the description Dec 20',
    'You set the due date to Dec 31 Dec 20',
    'You removed the due date Dec 20',
    'Jonas Weiß took the task Dec 20',
    'You unassigned it Dec 20',
    'You assigned it to Jonas Weiß Dec 20',
    'Someone cancelled the task Dec 20',
  ]);
});

test.each([
  ['2026-12-27T09:05:00', '09:05'],
  ['2026-12-19T09:05:00', 'Dec 19'],
  ['2025-12-19T09:05:00', 'Dec 19, 2025'],
])('a change at %s is dated %s on 27 December 2026', (at, words) => {
  expect(whenInWords(new Date(at), '2026-12-27')).toBe(words);
});

test('the history says so while it loads, and when it is empty', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  const answer = Promise.withResolvers<void>();
  session.auditLogsHeldUntil = answer.promise;

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  expect(within(region).getByText('Loading history…')).toBeVisible();
  expect(within(region).queryByRole('status')).not.toBeInTheDocument();
  answer.resolve();
  expect(await within(region).findByText('No history yet')).toBeVisible();
});

test('a history that did not load is asked for again, and the task stays', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogAnswer = 'unavailable';
  const { user } = open(`${tasksAddress}/${task.id}`);

  const region = await history();
  expect(
    await within(region).findByText('History didn’t load.', {}, { timeout: 5000 }),
  ).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Fix the sign-in' })).toBeVisible();

  session.auditLogAnswer = 'served';
  session.auditLogs.set(task.id, [entryOf(task.id, { action: 'created' })]);
  await user.click(within(region).getByRole('button', { name: 'Try again' }));

  expect(await within(region).findByText('You created the task')).toBeVisible();
  expect(within(region).queryByText('History didn’t load.')).not.toBeInTheDocument();
});

test('a task deleted meanwhile is shown as gone when its history is asked for', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  const answer = Promise.withResolvers<void>();
  session.auditLogsHeldUntil = answer.promise;
  open(`${tasksAddress}/${task.id}`);
  await screen.findByRole('heading', { name: 'Fix the sign-in' });

  session.tasks = [];
  answer.resolve();

  expect(
    await screen.findByRole('heading', { name: 'This task isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('a change made in the panel shows in the history', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [entryOf(task.id, { action: 'created' })]);
  const { user } = open(`${tasksAddress}/${task.id}`);
  const region = await history();
  await within(region).findByText('You created the task');

  await user.click(await screen.findByRole('button', { name: 'Start' }));

  expect(await within(region).findByText('You started the task')).toBeVisible();
});

test('a viewer reads the history too', async () => {
  const session = playMonolith('signed-in');
  session.makeViewer();
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [entryOf(task.id, { action: 'created', actorId: '8' })]);

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  expect(await within(region).findByText('Jonas Weiß created the task')).toBeVisible();
});

test('without the members, the history says a member did it rather than someone', async () => {
  const session = playMonolith('signed-in');
  session.membersAnswer = 'unavailable';
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [
    entryOf(task.id, { action: 'created', actorId: '8' }),
    entryOf(task.id, {
      actorId: '8',
      changes: { old: { assignee_id: null }, new: { assignee_id: 9 } },
    }),
  ]);

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  expect(
    await within(region).findByText('A member created the task', {}, { timeout: 5000 }),
  ).toBeVisible();
  expect(within(region).getByText('A member assigned it to a member')).toBeVisible();
});

test('a history that did not load says only that, while the members are still on their way', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogAnswer = 'unavailable';
  const members = Promise.withResolvers<void>();
  session.membersHeldUntil = members.promise;
  onTestFinished(() => {
    members.resolve();
  });

  open(`${tasksAddress}/${task.id}`);

  const region = await history();
  expect(
    await within(region).findByText('History didn’t load.', {}, { timeout: 5000 }),
  ).toBeVisible();
  expect(within(region).queryByText('Loading history…')).not.toBeInTheDocument();
});

test('a change made while the history is on its way shows once it arrives', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [entryOf(task.id, { action: 'created' })]);
  const first = Promise.withResolvers<void>();
  session.auditLogsHeldUntil = first.promise;
  const { user } = open(`${tasksAddress}/${task.id}`);
  const region = await history();

  await user.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByRole('button', { name: 'Submit for review' });
  first.resolve();

  expect(await within(region).findByText('You started the task')).toBeVisible();
});

test('a history that failed to refresh after a change says so and keeps what it had', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Fix the sign-in' });
  session.tasks = [task];
  session.auditLogs.set(task.id, [entryOf(task.id, { action: 'created' })]);
  const { user } = open(`${tasksAddress}/${task.id}`);
  const region = await history();
  await within(region).findByText('You created the task');

  session.auditLogAnswer = 'unavailable';
  await user.click(await screen.findByRole('button', { name: 'Start' }));

  expect(
    await within(region).findByText('History didn’t load.', {}, { timeout: 5000 }),
  ).toBeVisible();
  expect(within(region).getByText('You created the task')).toBeVisible();
});

test('a task just created has its creation in its history', async () => {
  playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);

  await user.type(await screen.findByLabelText('Title'), 'Write the release notes{Enter}');

  await screen.findByRole('heading', { name: 'Write the release notes' });
  expect(await within(await history()).findByText('You created the task')).toBeVisible();
});
