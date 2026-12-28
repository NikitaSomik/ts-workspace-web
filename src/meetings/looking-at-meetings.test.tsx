import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { meetingOf } from '../test/played-meetings';
import { harborStudio, personal } from '../test/played-workspaces';

const workspaceId = harborStudio.id;
const address = `/workspaces/${workspaceId}/meetings`;
const group = (name: string) => screen.findByRole('region', { name });
const rowsIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((row) => row.textContent);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T12:00:00') });
});
afterEach(() => {
  vi.useRealTimers();
});

test('meetings going on come first, then those that ended, the last started on top', async () => {
  const session = playMonolith('signed-in');
  session.meet.meetings = [
    meetingOf({
      workspaceId,
      name: 'Planning',
      startedAt: '2025-12-19T09:00',
      endedAt: '2025-12-19T10:05',
    }),
    meetingOf({
      workspaceId,
      name: 'Retro',
      startedAt: '2026-12-20T16:00',
      endedAt: '2026-12-20T16:40',
      creatorId: '99',
    }),
    meetingOf({ workspaceId, name: 'Design review', startedAt: '2026-12-21T09:30' }),
    meetingOf({ workspaceId, startedAt: '2026-12-21T11:00', creatorId: '8' }),
    meetingOf({ workspaceId: personal.id, name: 'Elsewhere' }),
  ];
  const { user } = open(`/workspaces/${workspaceId}/tasks`);

  await user.click(await screen.findByRole('link', { name: 'Meetings' }));

  expect(await screen.findByRole('heading', { name: 'Meetings' })).toHaveFocus();
  expect(document.title).toBe('Meetings · Workspace');
  expect(screen.getByRole('link', { name: 'Meetings' })).toHaveAttribute('aria-current', 'page');
  await screen.findAllByText('Jonas Weiß');
  expect(rowsIn(await group('Now'))).toEqual([
    'MeetingJonas WeißDec 21, 11:00',
    'Design reviewYouDec 21, 09:30',
  ]);
  expect(rowsIn(await group('Ended'))).toEqual([
    'RetroSomeone who leftDec 20, 16:0040 min',
    'PlanningYouDec 19, 2025, 09:001 hr 5 min',
  ]);
  expect(screen.getByRole('link', { name: 'Meeting Dec 21, 11:00' })).toBeVisible();
});

test('a workspace without meetings says how to have one', async () => {
  playMonolith('signed-in');
  open(address);

  expect(
    await screen.findByText('No meetings yet. Start one, and your team finds it here.'),
  ).toBeVisible();
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
});

test('who may not start meetings sees them and is not offered to start one', async () => {
  const session = playMonolith('signed-in');
  session.meet.meetings = [meetingOf({ workspaceId, name: 'Design review' })];
  session.makeViewer();
  open(address);

  expect(await screen.findByRole('link', { name: 'Design review' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Start a meeting' })).not.toBeInTheDocument();
});

test('who may not start meetings is not told to when there are none', async () => {
  const session = playMonolith('signed-in');
  session.makeViewer();
  open(address);

  expect(await screen.findByText('No meetings yet')).toBeVisible();
});

test('the page says that it is loading, and nothing of there being no meetings', async () => {
  const session = playMonolith('signed-in');
  const lists = Promise.withResolvers<void>();
  session.meet.listsHeldUntil = lists.promise;
  open(address);

  await screen.findByRole('heading', { name: 'Meetings' });
  expect(await screen.findByText('Loading…')).toBeVisible();
  expect(screen.queryByText(/No meetings yet/)).not.toBeInTheDocument();
  lists.resolve();

  expect(await screen.findByText(/No meetings yet/)).toBeVisible();
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
});

test('a list that fails is asked for again, and the other one is shown meanwhile', async () => {
  const session = playMonolith('signed-in');
  session.meet.failingStatus = 'open';
  session.meet.meetings = [
    meetingOf({ workspaceId, name: 'Design review' }),
    meetingOf({ workspaceId, name: 'Retro', endedAt: '2026-12-20T15:00' }),
  ];
  const { user, queryClient } = open(address);
  queryClient.setDefaultOptions({ queries: { retry: false } });
  expect(await screen.findByRole('link', { name: 'Retro' })).toBeVisible();

  const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  session.meet.failingStatus = undefined;
  await user.click(retry);

  expect(await screen.findByRole('link', { name: 'Design review' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Now' })).toHaveFocus();
});

test('the rest of a long list comes on demand', async () => {
  const session = playMonolith('signed-in');
  session.meet.meetings = Array.from({ length: 21 }, (_, index) =>
    meetingOf({
      workspaceId,
      name: `Meeting ${index + 1}`,
      startedAt: `2026-12-20T10:${String(index).padStart(2, '0')}`,
      endedAt: '2026-12-20T11:00',
    }),
  );
  const { user } = open(address);
  const ended = await group('Ended');
  expect(within(ended).getAllByRole('listitem')).toHaveLength(20);
  expect(within(ended).getByText('21')).toBeVisible();

  await user.click(within(ended).getByRole('button', { name: 'Show more' }));

  await waitFor(() => {
    expect(within(ended).getByRole('link', { name: 'Meeting 1' })).toHaveFocus();
  });
  expect(within(ended).queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
});

test('a workspace the user was taken out of meanwhile is not here', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`/workspaces/${workspaceId}/tasks`);
  const meetings = await screen.findByRole('link', { name: 'Meetings' });
  session.takeOutUser(workspaceId);

  await user.click(meetings);

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('an expired access token is refreshed for Meet as for the monolith', async () => {
  const session = playMonolith('signed-in');
  session.meet.meetings = [meetingOf({ workspaceId, name: 'Design review' })];
  const { user } = open(`/workspaces/${workspaceId}/tasks`);
  const meetings = await screen.findByRole('link', { name: 'Meetings' });
  await screen.findByText('No tasks yet');
  session.access = 'expired';

  await user.click(meetings);

  expect(await screen.findByRole('link', { name: 'Design review' })).toBeVisible();
  expect(session.received.filter((request) => request === 'refresh')).toHaveLength(1);
});
