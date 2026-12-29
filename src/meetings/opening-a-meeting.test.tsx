import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { meetingOf } from '../test/played-meetings';
import { harborStudio, personal } from '../test/played-workspaces';

const workspaceId = harborStudio.id;
const meetingsAddress = `/workspaces/${workspaceId}/meetings`;
const addressOf = ({ id }: { id: string }) => `${meetingsAddress}/${id}`;
const endButton = () => screen.findByRole('button', { name: 'End for everyone' });
const fact = (term: string) => screen.getByText(term).nextElementSibling;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T12:00:00') });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Answers the question "End for everyone" asks. */
async function end(user: UserEvent) {
  await user.click(await endButton());
  const question = await screen.findByRole('alertdialog', {
    name: 'End this meeting for everyone?',
  });
  expect(question).toHaveAccessibleDescription(
    'Whoever is in it is disconnected, and nobody can join it again.',
  );
  await user.click(within(question).getByRole('button', { name: 'End for everyone' }));
  return question;
}

test('a meeting going on says who started it, when, and whether it is recorded', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({
    workspaceId,
    name: 'Design review',
    creatorId: '8',
    recording: { language: 'de', state: 'recording' },
  });
  session.meet.meetings = [meeting];
  const { user, address } = open(meetingsAddress);

  await user.click(await screen.findByRole('link', { name: 'Design review' }));

  expect(await screen.findByRole('heading', { name: 'Design review' })).toHaveFocus();
  expect(address()).toBe(addressOf(meeting));
  expect(document.title).toBe('Design review · Workspace');
  expect(screen.getByText('Now')).toBeVisible();
  await waitFor(() => {
    expect(fact('Started')).toHaveTextContent('Dec 20, 14:05, by Jonas Weiß');
  });
  expect(fact('Recording')).toHaveTextContent('Sound is recorded, in German');
  expect(screen.queryByText('Ended')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Meetings' })).toHaveAttribute('aria-current', 'page');

  await user.click(screen.getByRole('link', { name: 'All meetings' }));
  expect(await screen.findByRole('heading', { name: 'Meetings' })).toHaveFocus();
});

test.each([
  { recording: undefined, words: 'It wasn’t recorded' },
  { recording: { state: 'recording' }, words: 'Sound was recorded' },
  { recording: { state: 'handed_over', language: 'en' }, words: 'Sound was recorded, in English' },
  { recording: { state: 'empty' }, words: 'There was no sound to record' },
] as const)(
  'a meeting that ended says how long it lasted: $words',
  async ({ recording, words }) => {
    const session = playMonolith('signed-in');
    const meeting = meetingOf({
      workspaceId,
      endedAt: '2026-12-20T16:10',
      ...(recording !== undefined && { recording }),
    });
    session.meet.meetings = [meeting];
    open(addressOf(meeting));

    await screen.findByRole('heading', { name: 'Meeting, Dec 20, 14:05' });
    expect(screen.getByRole('status')).toHaveTextContent('Ended');
    expect(screen.getByText('Dec 20, 16:10 (2 hr 5 min)')).toBeVisible();
    expect(screen.getByText(words)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'End for everyone' })).not.toBeInTheDocument();
  },
);

test('the one who started a meeting ends it after a question', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));
  await endButton();
  expect(fact('Started')).toHaveTextContent('Dec 20, 14:05, by you');

  await end(user);

  expect(await screen.findByText('Dec 20, 14:40 (35 min)')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Design review' })).toHaveFocus();
  expect(screen.queryByRole('button', { name: 'End for everyone' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'All meetings' }));
  const ended = await screen.findByRole('region', { name: 'Ended' });
  expect(within(ended).getByRole('link', { name: 'Design review' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Now' })).not.toBeInTheDocument();
});

test('a meeting is kept going when the question is given up', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));

  await user.click(await endButton());
  await user.click(await screen.findByRole('button', { name: 'Keep it going' }));

  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
  expect(await endButton()).toHaveFocus();
  expect(session.meet.ends).toBe(0);
});

test('a meeting is not offered to be ended by someone who did not start it', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review', creatorId: '8' });
  session.meet.meetings = [meeting];
  open(addressOf(meeting));

  await screen.findByRole('heading', { name: 'Design review' });
  expect(screen.queryByRole('button', { name: 'End for everyone' })).not.toBeInTheDocument();
});

test('a meeting that ended meanwhile is shown as it ended', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));
  await endButton();
  session.meet.end(meeting.id, '2026-12-20T14:06');

  await end(user);

  expect(await screen.findByText('Dec 20, 14:06 (1 min)')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each(['unavailable', 'unreachable'] as const)(
  'when Meet is %s, the question stays and is answered again',
  async (answer) => {
    const session = playMonolith('signed-in');
    const meeting = meetingOf({ workspaceId, name: 'Design review' });
    session.meet.meetings = [meeting];
    session.meet.changesAnswer = answer;
    const { user } = open(addressOf(meeting));

    const question = await end(user);
    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Workspace isn’t answering. Try again.',
    );
    session.meet.changesAnswer = 'served';
    await user.click(within(question).getByRole('button', { name: 'End for everyone' }));

    expect(await screen.findByText('Dec 20, 14:40 (35 min)')).toBeVisible();
  },
);

test('a meeting that was ended is not shown as going on when Meet falls silent after it', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));
  await endButton();
  session.meet.readAnswer = 'unavailable';

  await end(user);

  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Ended');
  });
  expect(screen.queryByText(/^Dec 28/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'End for everyone' })).not.toBeInTheDocument();
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(session.meet.ends).toBe(1);
});

test('a session that is over while the end is asked for leads to sign-in', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));
  await endButton();
  session.meet.readAnswer = 'unavailable';
  await end(user);
  await waitFor(() => {
    expect(screen.getByRole('status')).toHaveTextContent('Ended');
  });

  session.access = 'expired';
  session.refresh = 'expired';

  expect(await screen.findByRole('button', { name: 'Sign in' }, { timeout: 3000 })).toBeVisible();
});

test('a meeting out of reach by the time it is ended is not here', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const { user } = open(addressOf(meeting));
  await endButton();
  session.meet.meetings = [];

  await end(user);

  expect(
    await screen.findByRole('heading', { name: 'This meeting isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('a meeting of another workspace, or of none, is not here', async () => {
  const session = playMonolith('signed-in');
  const elsewhere = meetingOf({ workspaceId: personal.id, name: 'Elsewhere' });
  session.meet.meetings = [elsewhere];
  const { router } = open(addressOf(elsewhere));

  const notHere = { name: 'This meeting isn’t here, or you can’t see it' };
  expect(await screen.findByRole('heading', notHere)).toHaveFocus();
  expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();

  await router.navigate({
    to: '/workspaces/$workspaceId/meetings/$meetingId',
    params: { workspaceId, meetingId: 'mobile' },
  });
  expect(await screen.findByRole('heading', notHere)).toBeVisible();
});

test('a meeting that takes its time to open says that it is loading', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const answer = Promise.withResolvers<void>();
  session.meet.readHeldUntil = answer.promise;
  open(addressOf(meeting));

  expect(await screen.findByText('Loading…')).toBeVisible();
  answer.resolve();

  expect(await screen.findByRole('heading', { name: 'Design review' })).toBeVisible();
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
});

test('a meeting ended right after its start lasted under a minute', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, endedAt: '2026-12-20T14:05:59' });
  session.meet.meetings = [meeting];
  open(addressOf(meeting));

  expect(await screen.findByText('Dec 20, 14:05 (under a minute)')).toBeVisible();
});

test('a meeting that does not open is asked for again', async () => {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  session.meet.readAnswer = 'unavailable';
  const { user } = open(addressOf(meeting));

  await screen.findByRole('heading', { name: 'This meeting didn’t open' }, { timeout: 5000 });
  session.meet.readAnswer = 'served';
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByRole('heading', { name: 'Design review' })).toBeVisible();
});
