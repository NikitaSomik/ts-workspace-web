import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { meetingOf, type MeetingResource } from '../test/played-meetings';
import { phraseOf } from '../test/played-transcripts';
import { harborStudio } from '../test/played-workspaces';

const workspaceId = harborStudio.id;
const addressOf = ({ id }: { id: string }) => `/workspaces/${workspaceId}/meetings/${id}`;
const transcript = () => screen.findByRole('region', { name: 'Transcript' });

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
    now: new Date('2026-12-20T14:42:00'),
    shouldAdvanceTime: true,
  });
});
afterEach(() => {
  vi.useRealTimers();
});

type State = NonNullable<MeetingResource['attributes']['recording_state']>;

/** A meeting that began at 14:05 and has ended. */
function playMeeting({
  state = 'handed_over',
  endedAt = '2026-12-20T14:40',
}: { state?: State; endedAt?: string } = {}) {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({
    workspaceId,
    name: 'Design review',
    endedAt,
    recording: { state },
  });
  session.meet.meetings = [meeting];
  return { session, meeting };
}

/** What stands in the transcript, one line for each time someone speaks. */
const said = (region: HTMLElement) =>
  within(region)
    .getAllByRole('listitem')
    .map((item) =>
      [...item.querySelectorAll('p')]
        .flatMap((line) => [...line.childNodes].map(({ textContent }) => textContent))
        .join(' | '),
    );

test('a transcript tells who said what and when, one’s phrases in a row as one', async () => {
  vi.setSystemTime(new Date('2026-12-20T15:20:00'));
  const { session, meeting } = playMeeting({ endedAt: '2026-12-20T15:08' });
  session.transcript.keep(meeting.id, {
    language: 'de',
    phrases: [
      phraseOf({
        userId: '7',
        startedAt: '2026-12-20T14:05:04.200',
        endedAt: '2026-12-20T14:05:07',
        text: 'Guten Tag.',
      }),
      phraseOf({ userId: '7', startedAt: '2026-12-20T14:05:37', text: 'Fangen wir an.' }),
      phraseOf({ userId: '7', startedAt: '2026-12-20T14:06:08', text: 'Noch jemand?' }),
      phraseOf({ userId: '8', startedAt: '2026-12-20T14:17:40', text: 'Ja, ich höre.' }),
      phraseOf({ userId: '99', startedAt: '2026-12-20T15:07:09', text: 'Bis bald!' }),
    ],
  });
  open(addressOf(meeting));

  const region = await transcript();
  await waitFor(() => {
    expect(said(region)).toEqual([
      'You | 0:04 | Guten Tag. Fangen wir an.',
      'You | 1:08 | Noch jemand?',
      'Jonas Weiß | 12:40 | Ja, ich höre.',
      'Someone who left | 1:02:09 | Bis bald!',
    ]);
  });
  expect(
    within(region).getByText(
      'The transcript is in German. A computer wrote it, so some words may be wrong.',
    ),
  ).toBeVisible();
  expect(within(region).getByText('Ja, ich höre.')).toHaveAttribute('lang', 'de');
  expect(within(region).queryByText(/sound was lost/)).not.toBeInTheDocument();
});

const WRITING =
  'The transcript is being written. It takes a few minutes, and shows here by itself.';
const helloFromJonas = {
  language: 'en' as const,
  phrases: [phraseOf({ userId: '8', startedAt: '2026-12-20T14:05:10', text: 'Hello.' })],
};
const pass = (minutes: number) => vi.advanceTimersByTimeAsync(minutes * 60_000);

test('a transcript shows by itself, from the recording on its way to the words', async () => {
  const { session, meeting } = playMeeting({ state: 'recording' });
  open(addressOf(meeting));

  expect(await screen.findByText(WRITING)).toBeVisible();
  expect(session.transcript.reads).toBe(0);

  meeting.attributes.recording_state = 'handed_over';
  session.transcript.keep(meeting.id, { status: 'queued' });
  const answer = Promise.withResolvers<void>();
  session.transcript.heldUntil = answer.promise;
  await pass(1);
  expect(session.transcript.reads).toBe(1);
  expect(screen.getByText(WRITING)).toBeVisible();
  answer.resolve();
  await pass(1);
  expect(screen.getByText(WRITING)).toBeVisible();
  session.transcript.keep(meeting.id, { status: 'processing' });
  await pass(1);
  expect(screen.getByText(WRITING)).toBeVisible();

  session.transcript.keep(meeting.id, helloFromJonas);
  await pass(1);

  expect(await screen.findByText('Hello.')).toBeVisible();
  expect(screen.queryByText(WRITING)).not.toBeInTheDocument();
  expect(
    screen.getByText(/^The transcript is in English\./).closest('[aria-live="polite"]'),
  ).not.toBeNull();
  expect(screen.getByRole('heading', { name: 'Design review' })).toHaveFocus();
  const { reads } = session.transcript;
  await pass(10);
  expect(session.transcript.reads).toBe(reads);
});

test('a transcript that takes over an hour is no longer asked for, until one comes back', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, { status: 'queued' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  await pass(62);

  expect(
    await screen.findByText('The transcript is taking longer than usual. Come back to it later.'),
  ).toBeVisible();
  const { reads } = session.transcript;
  await pass(30);
  expect(session.transcript.reads).toBe(reads);

  session.transcript.keep(meeting.id, helloFromJonas);
  window.dispatchEvent(new Event('visibilitychange'));
  expect(await screen.findByText('Hello.')).toBeVisible();
});

test('a recording that is not handed over within an hour is no longer asked about', async () => {
  const { session, meeting } = playMeeting({ state: 'recording' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  await pass(62);

  expect(
    await screen.findByText('The transcript is taking longer than usual. Come back to it later.'),
  ).toBeVisible();
  const { reads } = session.meet;
  await pass(30);
  expect(session.meet.reads).toBe(reads);
});

test('a service that is silent just after the recording was handed over is asked again', async () => {
  const { session, meeting } = playMeeting({ state: 'recording' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  meeting.attributes.recording_state = 'handed_over';
  session.transcript.keep(meeting.id, helloFromJonas);
  session.transcript.answer = 'unavailable';
  await pass(2);
  expect(session.transcript.reads).toBeGreaterThan(0);
  expect(screen.getByText(WRITING)).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  session.transcript.answer = 'served';
  await pass(1);

  expect(await screen.findByText('Hello.')).toBeVisible();
});

test('a service that falls silent while the transcript is being written is asked again', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, { status: 'processing' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  session.transcript.answer = 'unavailable';
  await pass(3);
  expect(screen.getByText(WRITING)).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  session.transcript.answer = 'served';
  session.transcript.keep(meeting.id, helloFromJonas);
  await pass(2);

  expect(await screen.findByText('Hello.')).toBeVisible();
});

test.each([
  {
    kept: { status: 'failed' as const },
    words: 'The sound couldn’t be turned into text, so this meeting has no transcript.',
  },
  { kept: { phrases: [] }, words: 'No words were heard in the recording.' },
  { kept: undefined, words: 'The transcript of this meeting isn’t here.' },
])('a meeting without words says why: $words', async ({ kept, words }) => {
  const { session, meeting } = playMeeting();
  if (kept !== undefined) {
    session.transcript.keep(meeting.id, kept);
  }
  open(addressOf(meeting));

  expect(await screen.findByText(words)).toBeVisible();
  expect(within(await transcript()).queryByRole('list')).not.toBeInTheDocument();
  const { reads } = session.transcript;
  await pass(5);
  expect(session.transcript.reads).toBe(reads);
});

test('whose sound was lost is told by name', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, { ...helloFromJonas, lost_user_ids: [7, 8, 98, 99] });
  open(addressOf(meeting));

  expect(
    await screen.findByText(
      'Some sound was lost, so words may be missing from: You, Jonas Weiß, Someone who left.',
    ),
  ).toBeVisible();
});

test('a transcript that does not open is asked for again, and the page stays', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, helloFromJonas);
  const answer = Promise.withResolvers<void>();
  session.transcript.heldUntil = answer.promise;
  session.transcript.answer = 'unavailable';
  const { user } = open(addressOf(meeting));

  expect(await within(await transcript()).findByText('Loading…')).toBeVisible();
  answer.resolve();
  await pass(1);
  expect(await screen.findByRole('alert')).toHaveTextContent('Workspace isn’t answering.');
  expect(screen.getByText('Sound was recorded')).toBeVisible();
  session.transcript.answer = 'served';
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Hello.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Transcript' })).toHaveFocus();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test.each([
  { name: 'goes on', endedAt: undefined, recording: { state: 'recording' } },
  { name: 'was not recorded', endedAt: '2026-12-20T14:40', recording: undefined },
  { name: 'had no sound', endedAt: '2026-12-20T14:40', recording: { state: 'empty' } },
] as const)('a meeting that $name has no place for a transcript', async (facts) => {
  const session = playMonolith('signed-in');
  const { endedAt, recording } = facts;
  const meeting = meetingOf({
    workspaceId,
    name: 'Design review',
    ...(endedAt !== undefined && { endedAt }),
    ...(recording !== undefined && { recording }),
  });
  session.meet.meetings = [meeting];
  open(addressOf(meeting));

  expect(await screen.findByText('Recording')).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Transcript' })).not.toBeInTheDocument();
  await pass(2);
  expect(session.transcript.reads).toBe(0);
});

test('an expired access token is refreshed for Transcript as for the monolith', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, { status: 'queued' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  session.access = 'expired';
  session.transcript.keep(meeting.id, helloFromJonas);
  await pass(1);

  expect(await screen.findByText('Hello.')).toBeVisible();
  expect(session.received.filter((request) => request === 'refresh')).toHaveLength(1);
});

test('a session that is over while the transcript is awaited leads to sign-in', async () => {
  const { session, meeting } = playMeeting();
  session.transcript.keep(meeting.id, { status: 'queued' });
  open(addressOf(meeting));
  await screen.findByText(WRITING);

  session.access = 'expired';
  session.refresh = 'expired';
  await pass(1);

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
});
