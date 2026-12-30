import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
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

/** A meeting with two turns: Marta's at 0:04, and Jonas's of two phrases at 12:40. */
function playTranscript({ words = 'On Safari you land back on the login page.' } = {}) {
  const session = playMonolith('signed-in');
  const meeting = meetingOf({
    workspaceId,
    name: 'Weekly sync',
    endedAt: '2026-12-20T14:40',
    recording: { state: 'handed_over' },
  });
  session.meet.meetings = [meeting];
  session.transcript.keep(meeting.id, {
    language: 'en',
    phrases: [
      phraseOf({ userId: '7', startedAt: '2026-12-20T14:05:04.200', text: 'Good morning.' }),
      phraseOf({
        userId: '8',
        startedAt: JONAS_SAID_AT,
        endedAt: '2026-12-20T14:17:44',
        text: words,
      }),
      phraseOf({
        userId: '8',
        startedAt: '2026-12-20T14:17:50',
        endedAt: '2026-12-20T14:17:52',
        text: 'Let’s fix it.',
      }),
    ],
  });
  const address = `/workspaces/${workspaceId}/meetings/${meeting.id}`;
  const at = new Date(JONAS_SAID_AT).toISOString();
  const originAt = (saidAt: string) => ({
    meeting_id: meeting.id,
    user_id: 8,
    said_at: new Date(saidAt).toISOString(),
  });
  return {
    session,
    meeting,
    address,
    formAddress: `${address}/tasks/new?user=8&at=${encodeURIComponent(at)}`,
    originAt,
  };
}

/** A read that fails is repeated before it counts as failed. */
const ONCE_TRIED_AGAIN = { timeout: 4000 };

const createLink = () => screen.findByRole('link', { name: 'Create task: Jonas Weiß, 12:40' });
const form = () => screen.findByRole('region', { name: 'New task' });
const titleField = () => screen.findByRole('textbox', { name: 'Title' });
const create = () => screen.getByRole('button', { name: 'Create task' });
/** The turn of Jonas in the transcript. */
const turn = async () => {
  const transcript = await screen.findByRole('region', { name: 'Transcript' });
  const words = await within(transcript).findByText(/Let’s fix it\.$/);
  const item = words.closest('li');
  if (item === null) {
    throw new Error('The words are not in a list');
  }
  return within(item);
};

test('a task is created from what someone said, and opens beside the transcript', async () => {
  const { session, address, originAt } = playTranscript();
  const { user, address: current } = open(address);

  await user.click(await createLink());
  const panel = within(await form());
  expect(
    await panel.findByText('On Safari you land back on the login page. Let’s fix it.'),
  ).toBeVisible();
  expect(panel.getByText('Jonas Weiß, 12:40')).toBeVisible();
  const title = await titleField();
  expect(title).toHaveValue('On Safari you land back on the login page. Let’s fix it.');
  expect(title).toHaveFocus();
  await user.keyboard('Fix the login');
  expect(title).toHaveValue('Fix the login');
  await user.click(create());

  const task = await screen.findByRole('region', { name: 'Task' });
  expect(within(task).getByRole('heading', { name: 'Fix the login' })).toHaveFocus();
  expect(current()).toBe(`${address}/tasks/${session.tasks[0]?.id}`);
  expect(session.tasks[0]?.attributes).toMatchObject({
    title: 'Fix the login',
    origin: originAt(JONAS_SAID_AT),
  });
  const said = await turn();
  await said.findByRole('link', { name: 'Fix the login' });
  expect(said.getByText(/^On Safari/)).toHaveRole('mark');
  expect(screen.getByText('Good morning.')).not.toHaveRole('mark');

  await user.keyboard('{Escape}');
  await waitFor(() => {
    expect(current()).toBe(address);
  });
  expect(said.getByRole('link', { name: 'Fix the login' })).toHaveFocus();
  expect(document.title).toBe('Weekly sync · Workspace');
});

test('words with tasks lead to each of them, with what became of it', async () => {
  const { session, address, originAt } = playTranscript();
  session.tasks = [
    taskOf({ title: 'Fix the login', origin: originAt(JONAS_SAID_AT), status: 'cancelled' }),
    taskOf({ title: 'Tell the client', origin: originAt('2026-12-20T14:17:51') }),
    taskOf({ title: 'Said by nobody', origin: originAt('2026-12-20T14:30') }),
    taskOf({ title: 'Written by hand' }),
  ];
  const { user, address: current } = open(address);

  const said = await turn();
  const link = await said.findByRole('link', { name: 'Fix the login' });
  expect(said.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
    'Fix the login Cancelled',
    'Tell the client To do',
  ]);
  expect(screen.queryByText('Said by nobody')).not.toBeInTheDocument();
  expect(screen.queryByText('Written by hand')).not.toBeInTheDocument();

  await user.click(link);
  expect(await screen.findByRole('heading', { name: 'Fix the login' })).toHaveFocus();
  expect(current()).toBe(`${address}/tasks/${session.tasks[0]?.id}`);
  expect(link).toHaveAttribute('aria-current', 'page');
});

test('more tasks than come at once are all shown', async () => {
  const { session, address, originAt } = playTranscript();
  session.tasks = Array.from({ length: 101 }, (_, index) =>
    taskOf({ title: `Task ${index + 1}`, origin: originAt(JONAS_SAID_AT) }),
  );
  open(address);

  const said = await turn();
  expect(await said.findByRole('link', { name: 'Task 101' })).toBeVisible();
  expect(said.getAllByRole('listitem')).toHaveLength(101);
});

test('a viewer sees the tasks of the words, and creates none', async () => {
  const { session, address, formAddress, originAt } = playTranscript();
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(JONAS_SAID_AT) })];
  session.makeViewer();
  const { user } = open(address);

  const said = await turn();
  await user.click(await said.findByRole('link', { name: 'Fix the login' }));
  expect(await screen.findByRole('heading', { name: 'Fix the login' })).toBeVisible();
  expect(screen.queryByRole('link', { name: /^Create task/ })).not.toBeInTheDocument();

  open(formAddress);
  expect(await screen.findByRole('heading', { name: 'You can’t create tasks here' })).toBeVisible();
  expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
});

test('when the tasks don’t load, the transcript is read all the same', async () => {
  const { session, address, originAt } = playTranscript();
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(JONAS_SAID_AT) })];
  session.meetingTasksAnswer = 'unavailable';
  const { user } = open(address);

  const said = await turn();
  expect(
    await screen.findByText(
      'The tasks created from these words aren’t shown.',
      {},
      ONCE_TRIED_AGAIN,
    ),
  ).toBeVisible();
  session.meetingTasksAnswer = 'served';
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await said.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Transcript' })).toHaveFocus();
  expect(screen.queryByText(/aren’t shown/)).not.toBeInTheDocument();
});

test('an untouched form closes at once, and gives the focus back', async () => {
  const { address } = playTranscript();
  const { user, address: current } = open(address);
  await user.click(await createLink());
  await titleField();

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(current()).toBe(address);
  });
  expect(await createLink()).toHaveFocus();
});

test('a form with something typed asks before it is closed', async () => {
  const { address } = playTranscript();
  const { user, address: current } = open(address);
  await user.click(await createLink());
  await user.type(await titleField(), ' Now');

  await user.keyboard('{Escape}');
  await user.click(await screen.findByRole('button', { name: 'Discard' }));

  await waitFor(() => {
    expect(current()).toBe(address);
  });
  expect(await createLink()).toHaveFocus();
});

test('the form opens by its address, and moves on to other words with it', async () => {
  const scrolledTo: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolledTo.push(this);
  });
  const { formAddress } = playTranscript();
  const { user } = open(formAddress);
  expect(await titleField()).toHaveValue(
    'On Safari you land back on the login page. Let’s fix it.',
  );

  await user.click(screen.getByRole('link', { name: 'Create task: You, 0:04' }));

  await waitFor(async () => {
    expect(await titleField()).toHaveValue('Good morning.');
  });
  expect(within(await form()).getByText('You, 0:04')).toBeVisible();
  expect(scrolledTo.at(-1)).toHaveTextContent(/Good morning\.$/);
});

test('when the monolith isn’t answering, the form stays and is sent again', async () => {
  const { session, formAddress } = playTranscript();
  session.changesAnswer = 'unavailable';
  const { user } = open(formAddress);
  await titleField();
  await user.keyboard('Fix the login{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Workspace isn’t answering. Try again.',
  );
  expect(await titleField()).toHaveValue('Fix the login');

  session.changesAnswer = 'served';
  await user.click(create());

  expect(await screen.findByRole('region', { name: 'Task' })).toBeVisible();
});

test('a right taken away meanwhile is explained, and what was typed stays', async () => {
  const { session, formAddress } = playTranscript();
  const { user } = open(formAddress);
  await titleField();
  await user.keyboard('Fix the login');
  session.makeViewer();

  await user.click(create());

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can no longer change tasks in this workspace.',
  );
  await waitFor(() => {
    expect(screen.queryByRole('link', { name: /^Create task/ })).not.toBeInTheDocument();
  });
  expect(await titleField()).toHaveValue('Fix the login');
});

test.each([
  { why: 'nobody spoke then', search: '?user=8&at=2026-12-20T03:00:00.000Z' },
  { why: 'someone else spoke then', search: '?user=9&at=JONAS' },
  { why: 'the address names no words', search: '' },
  { why: 'the address is broken', search: '?user=me&at=yesterday' },
])('words that aren’t there are not made a task: $why', async ({ search }) => {
  const { address } = playTranscript();
  const at = encodeURIComponent(new Date(JONAS_SAID_AT).toISOString());
  open(`${address}/tasks/new${search.replace('JONAS', at)}`);

  expect(
    await screen.findByRole('heading', { name: 'These words aren’t in the transcript' }),
  ).toHaveFocus();
  expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
});

test('words of a meeting in another workspace are not here', async () => {
  const { meeting, formAddress } = playTranscript();
  meeting.relationships.workspace.data.id = personal.id;
  open(formAddress);

  expect(
    await screen.findByRole('heading', { name: 'These words aren’t in the transcript' }),
  ).toBeVisible();
});

test('a transcript that is still being written has no words yet', async () => {
  const { session, meeting, formAddress } = playTranscript();
  session.transcript.keep(meeting.id, { status: 'processing' });
  open(formAddress);

  expect(
    await screen.findByRole('heading', { name: 'These words aren’t in the transcript' }),
  ).toBeVisible();
});

test.each(['transcript', 'meeting'] as const)(
  'when the %s isn’t answered, the form is asked for again',
  async (missing) => {
    const { session, formAddress } = playTranscript();
    session.transcript.answer = missing === 'transcript' ? 'unavailable' : 'served';
    session.meet.readAnswer = missing === 'meeting' ? 'unavailable' : 'served';
    const { user } = open(formAddress);
    const panel = await form();
    await within(panel).findByRole(
      'heading',
      { name: 'These words didn’t open' },
      ONCE_TRIED_AGAIN,
    );

    session.transcript.answer = 'served';
    session.meet.readAnswer = 'served';
    await user.click(within(panel).getByRole('button', { name: 'Try again' }));

    expect(await titleField()).toHaveFocus();
  },
);

test('long words are cut to a title, and quoted in full', async () => {
  const words = `${'word '.repeat(80)}end.`;
  const { formAddress } = playTranscript({ words });
  open(formAddress);

  expect(await titleField()).toHaveValue('word '.repeat(51).trim());
  const quote = within(await form()).getByText(/end\. Let’s fix it\.$/);
  expect(quote.closest('[lang]')).toHaveAttribute('lang', 'en');
  expect(quote).not.toHaveRole('mark');
});

test.each([
  { from: 'the start of the turn', saidAt: JONAS_SAID_AT },
  { from: 'the middle of the turn', saidAt: '2026-12-20T14:17:51' },
])('a deleted task from $from leaves the words as they were said', async ({ saidAt }) => {
  const { session, address, originAt } = playTranscript();
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(saidAt) })];
  const { user, address: current } = open(`${address}/tasks/${session.tasks[0]?.id}`);

  await user.click(await screen.findByRole('button', { name: 'Delete' }));
  await user.click(await screen.findByRole('button', { name: 'Delete task' }));

  expect(await screen.findByText('“Fix the login” is deleted.')).toBeVisible();
  expect(current()).toBe(address);
  const said = await turn();
  expect(said.getByText(/^On Safari/)).not.toHaveRole('mark');
  expect(document.activeElement).toHaveRole('listitem');
  expect(document.activeElement).toHaveTextContent(/Jonas Weiß.*Let’s fix it\.$/);
});

test('a form with something typed asks before it moves on to other words', async () => {
  const { formAddress } = playTranscript();
  const { user } = open(formAddress);
  await titleField();
  await user.keyboard('Fix the login');
  const others = screen.getByRole('link', { name: 'Create task: You, 0:04' });

  await user.click(others);
  await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
  expect(await titleField()).toHaveValue('Fix the login');

  await user.click(others);
  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  await waitFor(async () => {
    expect(await titleField()).toHaveValue('Good morning.');
  });
});

test('words said as the turn before them ends are in the turn they begin', async () => {
  const { session, meeting, address, originAt } = playTranscript();
  const [first, reply, second] = ['2026-12-20T14:17:00', '2026-12-20T14:17:05', JONAS_SAID_AT];
  session.transcript.keep(meeting.id, {
    language: 'en',
    phrases: [
      phraseOf({ userId: '8', startedAt: first, endedAt: second, text: 'It is broken.' }),
      phraseOf({ userId: '7', startedAt: reply, text: 'Yes.' }),
      phraseOf({
        userId: '8',
        startedAt: second,
        endedAt: '2026-12-20T14:17:52',
        text: 'Let’s fix it.',
      }),
    ],
  });
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(second) })];
  const { user } = open(address);

  expect(await screen.findAllByRole('link', { name: 'Fix the login' })).toHaveLength(1);
  expect((await turn()).getByRole('link', { name: 'Fix the login' })).toBeVisible();

  await user.click(await createLink());
  expect(await titleField()).toHaveValue('Let’s fix it.');
});

test('a task that turns out to be gone says so where the focus is', async () => {
  const { session, address, originAt } = playTranscript();
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(JONAS_SAID_AT) })];
  const { user } = open(`${address}/tasks/${session.tasks[0]?.id}`);
  const start = await screen.findByRole('button', { name: 'Start' });
  await turn();
  session.tasks = [];

  await user.click(start);

  expect(await screen.findByRole('heading', { name: /^This task isn’t here/ })).toHaveFocus();
});

test('Back after a task is created leads to the transcript, not to the form', async () => {
  const { session, address } = playTranscript();
  const { user, address: current, router } = open(address);
  await user.click(await createLink());
  await titleField();
  await user.keyboard('Fix the login{Enter}');
  await waitFor(() => {
    expect(current()).toBe(`${address}/tasks/${session.tasks[0]?.id}`);
  });

  router.history.back();

  await waitFor(() => {
    expect(current()).toBe(address);
  });
  expect(screen.queryByRole('region', { name: 'New task' })).not.toBeInTheDocument();
});

test('while the tasks are on their way, the transcript is read and says so', async () => {
  const { session, address, originAt } = playTranscript();
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt(JONAS_SAID_AT) })];
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  open(address);

  const said = await turn();
  expect(await screen.findByText('Loading tasks…')).toHaveRole('status');

  answer.resolve();
  expect(await said.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(screen.queryByText('Loading tasks…')).not.toBeInTheDocument();
});

test('a task created before the first answer about the tasks is shown all the same', async () => {
  const { session, address } = playTranscript();
  const firstAnswer = Promise.withResolvers<void>();
  session.tasksHeldUntil = firstAnswer.promise;
  const { user } = open(address);
  await screen.findByText('Loading tasks…');
  session.tasksHeldUntil = Promise.resolve();

  await user.click(await createLink());
  await titleField();
  await user.keyboard('Fix the login{Enter}');
  await screen.findByRole('region', { name: 'Task' });
  firstAnswer.resolve();

  expect(await (await turn()).findByRole('link', { name: 'Fix the login' })).toBeVisible();
});

test('a turn lasts until its last word, also when a shorter phrase is inside a longer one', async () => {
  const { session, meeting, address, originAt } = playTranscript();
  session.transcript.keep(meeting.id, {
    language: 'en',
    phrases: [
      phraseOf({
        userId: '8',
        startedAt: JONAS_SAID_AT,
        endedAt: '2026-12-20T14:17:55',
        text: 'It is broken.',
      }),
      phraseOf({
        userId: '8',
        startedAt: '2026-12-20T14:17:45',
        endedAt: '2026-12-20T14:17:47',
        text: 'Let’s fix it.',
      }),
    ],
  });
  session.tasks = [taskOf({ title: 'Fix the login', origin: originAt('2026-12-20T14:17:54') })];
  open(address);

  expect(await (await turn()).findByRole('link', { name: 'Fix the login' })).toBeVisible();
});
