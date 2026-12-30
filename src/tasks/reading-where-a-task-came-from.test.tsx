import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { transcriptQuery } from '../meetings/transcript';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { meetingOf } from '../test/played-meetings';
import { phraseOf } from '../test/played-transcripts';
import { harborStudio, personal, taskOf } from '../test/played-workspaces';

afterEach(() => {
  vi.restoreAllMocks();
});

const workspaceId = harborStudio.id;
const JONAS_SAID_AT = '2026-12-20T14:17:40.320';

/** A read that fails is repeated before it counts as failed. */
const ONCE_TRIED_AGAIN = { timeout: 4000 };

type OriginFacts = { name?: string | undefined; saidBy?: string; saidAt?: string };

/** A task that came from what was said from 12:40 on in a meeting. */
function playTaskOfMeeting({ saidBy = '8', saidAt = JONAS_SAID_AT, ...facts }: OriginFacts = {}) {
  const name = 'name' in facts ? facts.name : 'Weekly sync';
  const session = playMonolith('signed-in');
  const meeting = meetingOf({
    workspaceId,
    ...(name !== undefined && { name }),
    endedAt: '2026-12-20T14:40',
    recording: { state: 'handed_over' },
  });
  session.meet.meetings = [meeting];
  session.transcript.keep(meeting.id, {
    language: 'en',
    phrases: [
      phraseOf({ userId: '7', startedAt: '2026-12-20T14:05:04', text: 'Good morning.' }),
      phraseOf({
        userId: saidBy,
        startedAt: JONAS_SAID_AT,
        endedAt: '2026-12-20T14:17:50',
        text: 'On Safari you land back on the login page.',
      }),
    ],
  });
  const task = taskOf({
    title: 'Fix the login',
    origin: {
      meeting_id: meeting.id,
      user_id: Number(saidBy),
      said_at: new Date(saidAt).toISOString(),
    },
  });
  session.tasks = [task];
  return {
    session,
    meeting,
    taskAddress: `/workspaces/${workspaceId}/tasks/${task.id}`,
    meetingAddress: `/workspaces/${workspaceId}/meetings/${meeting.id}`,
    besideAddress: `/workspaces/${workspaceId}/meetings/${meeting.id}/tasks/${task.id}`,
  };
}

/** What was scrolled to, as jsdom has no layout. */
function watchScrolling() {
  const scrolledTo: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolledTo.push(this);
  });
  return scrolledTo;
}

const origin = () => screen.findByRole('region', { name: 'From a meeting' });

test('a task shows the words it came from, whose they are, when and where they were said', async () => {
  const { taskAddress } = playTaskOfMeeting({ saidAt: '2026-12-20T14:17:49' });
  open(taskAddress);

  const section = within(await origin());
  const words = await section.findByText('On Safari you land back on the login page.');
  expect(words).toHaveRole('mark');
  expect(words.closest('[lang]')).toHaveAttribute('lang', 'en');
  expect(await section.findByText('Jonas Weiß, 12:40')).toBeVisible();
  expect(section.getByRole('link', { name: 'Weekly sync, Dec 20, 14:05' })).toBeVisible();
});

test.each([
  { from: 'the list of tasks', beside: 'tasks' as const },
  { from: 'the meeting itself', beside: 'meeting' as const },
])('the link leads to the words in the transcript: from $from', async ({ beside }) => {
  const { taskAddress, besideAddress, meetingAddress } = playTaskOfMeeting({
    saidAt: '2026-12-20T14:17:45',
  });
  const scrolledTo = watchScrolling();
  const { user, address } = open(beside === 'tasks' ? taskAddress : besideAddress);

  await user.click(
    await within(await origin()).findByRole('link', { name: 'Weekly sync, Dec 20, 14:05' }),
  );

  const transcript = await screen.findByRole('region', { name: 'Transcript' });
  const turn = (
    await within(transcript).findByText('On Safari you land back on the login page.')
  ).closest('li');
  await waitFor(() => {
    expect(turn).toHaveFocus();
  });
  expect(turn).toHaveAttribute('aria-current', 'location');
  expect(scrolledTo.at(-1)).toBe(turn);
  expect(address().split('#')[0]).toBe(meetingAddress);
  expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('link', { name: 'Fix the login' }));
  await screen.findByRole('region', { name: 'Task' });
  await waitFor(() => {
    expect(turn).not.toHaveAttribute('aria-current');
  });
});

test('an address of words that aren’t there opens the meeting from its heading', async () => {
  const { meetingAddress } = playTaskOfMeeting();
  open(`${meetingAddress}#said-8-12`);

  await screen.findByText('On Safari you land back on the login page.');
  expect(screen.getByRole('heading', { name: 'Weekly sync' })).toHaveFocus();
});

test('a meeting without a name is told by when it began, and someone who left as such', async () => {
  const { taskAddress } = playTaskOfMeeting({ name: undefined, saidBy: '99' });
  open(taskAddress);

  const section = within(await origin());
  expect(await section.findByRole('link', { name: 'Meeting, Dec 20, 14:05' })).toBeVisible();
  expect(await section.findByText('Someone who left, 12:40')).toBeVisible();
});

test('a task written by hand came from nowhere', async () => {
  const session = playMonolith('signed-in');
  const task = taskOf({ title: 'Order a camera' });
  session.tasks = [task];
  open(`/workspaces/${workspaceId}/tasks/${task.id}`);

  await screen.findByRole('region', { name: 'History' });
  expect(screen.queryByRole('region', { name: 'From a meeting' })).not.toBeInTheDocument();
});

test.each([
  { why: 'the transcript is gone', phrases: undefined },
  { why: 'nobody said them', phrases: [] },
])('words that are no longer there are told so, with the meeting: $why', async ({ phrases }) => {
  const { session, meeting, taskAddress } = playTaskOfMeeting();
  if (phrases === undefined) {
    session.transcript.forget(meeting.id);
  } else {
    session.transcript.keep(meeting.id, { phrases });
  }
  open(taskAddress);

  const section = within(await origin());
  expect(await section.findByText('These words aren’t in the transcript any more.')).toBeVisible();
  expect(await section.findByText('Jonas Weiß, 12:40')).toBeVisible();
  expect(section.getByRole('link', { name: 'Weekly sync, Dec 20, 14:05' })).toBeVisible();
  expect(section.queryByRole('mark')).not.toBeInTheDocument();
});

test.each(['gone', 'in another workspace'] as const)(
  'a meeting that is %s gives nothing away',
  async (state) => {
    const { session, meeting, taskAddress } = playTaskOfMeeting();
    if (state === 'gone') {
      session.meet.meetings = [];
    } else {
      meeting.relationships.workspace.data.id = personal.id;
    }
    open(taskAddress);

    const section = within(await origin());
    expect(await section.findByText('This meeting isn’t here, or you can’t see it.')).toBeVisible();
    expect(section.queryByRole('link')).not.toBeInTheDocument();
    expect(session.transcript.reads).toBe(0);
  },
);

test.each(['transcript', 'meeting'] as const)(
  'when the %s isn’t answered, the task is there and the words are asked for again',
  async (missing) => {
    const { session, taskAddress } = playTaskOfMeeting();
    session.transcript.answer = missing === 'transcript' ? 'unavailable' : 'served';
    session.meet.readAnswer = missing === 'meeting' ? 'unavailable' : 'served';
    const { user } = open(taskAddress);
    const section = within(await origin());
    expect(await section.findByText('The words didn’t load.', {}, ONCE_TRIED_AGAIN)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
    expect(section.queryAllByRole('link')).toHaveLength(missing === 'transcript' ? 1 : 0);

    session.transcript.answer = 'served';
    session.meet.readAnswer = 'served';
    await user.click(section.getByRole('button', { name: 'Try again' }));

    expect(await section.findByText('On Safari you land back on the login page.')).toBeVisible();
    expect(section.getByRole('heading', { name: 'From a meeting' })).toHaveFocus();
  },
);

test('while the words are on their way, the panel says so', async () => {
  const { session, taskAddress } = playTaskOfMeeting();
  const answer = Promise.withResolvers<void>();
  session.transcript.heldUntil = answer.promise;
  open(taskAddress);

  const section = within(await origin());
  expect(await section.findByText('Loading the words…')).toBeVisible();

  answer.resolve();
  expect(await section.findByText('On Safari you land back on the login page.')).toBeVisible();
  expect(section.queryByText('Loading the words…')).not.toBeInTheDocument();
});

test('Back to the address of the words leaves the reader where they were', async () => {
  const { session, meeting, taskAddress } = playTaskOfMeeting();
  session.tasks = [
    ...session.tasks,
    taskOf({
      title: 'Say good morning',
      origin: {
        meeting_id: meeting.id,
        user_id: 7,
        said_at: new Date('2026-12-20T14:05:04').toISOString(),
      },
    }),
  ];
  const { user, address, router } = open(taskAddress);
  await user.click(await within(await origin()).findByRole('link', { name: /^Weekly sync/ }));
  const other = await screen.findByRole('link', { name: 'Say good morning' });
  await user.click(other);
  await screen.findByRole('region', { name: 'Task' });
  const scrolledTo = watchScrolling();

  router.history.back();

  await waitFor(() => {
    expect(address()).toContain('#said-8-');
  });
  await waitFor(() => {
    expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
  });
  expect(other).toHaveFocus();
  expect(scrolledTo).toEqual([]);
});

test('words that come late don’t take the focus from someone who has gone on', async () => {
  const { session, meetingAddress } = playTaskOfMeeting();
  const answer = Promise.withResolvers<void>();
  session.transcript.heldUntil = answer.promise;
  const { user } = open(`${meetingAddress}#said-8-${new Date(JONAS_SAID_AT).getTime()}`);
  await screen.findByRole('heading', { name: 'Weekly sync' });
  await user.tab({ shift: true });
  const allMeetings = screen.getByRole('link', { name: 'All meetings' });
  expect(allMeetings).toHaveFocus();

  answer.resolve();

  await screen.findByText('On Safari you land back on the login page.');
  expect(allMeetings).toHaveFocus();
});

test.each(['served', 'unavailable'] as const)(
  'a transcript seen while it was being written is asked for again: %s',
  async (answer) => {
    const { session, meeting, taskAddress } = playTaskOfMeeting();
    const { queryClient } = open(taskAddress);
    // Before the task is there, as if the meeting had been looked at earlier.
    queryClient.setQueryData(transcriptQuery(meeting.id).queryKey, { state: 'being-written' });
    session.transcript.answer = answer;

    const section = within(await origin());
    expect(section.queryByText(/any more/)).not.toBeInTheDocument();
    expect(
      await section.findByText(
        answer === 'served'
          ? 'On Safari you land back on the login page.'
          : 'The words didn’t load.',
        {},
        ONCE_TRIED_AGAIN,
      ),
    ).toBeVisible();
  },
);
