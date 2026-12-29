import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio } from '../test/played-workspaces';

const workspaceId = harborStudio.id;
const meetingsAddress = `/workspaces/${workspaceId}/meetings`;
const startLink = () => screen.findByRole('link', { name: 'Start a meeting' });
const nameField = () => screen.findByRole('textbox', { name: 'Name (optional)' });
const recorded = () => screen.getByRole('checkbox', { name: 'Record it for a transcript' });
const start = () => screen.getByRole('button', { name: 'Start meeting' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T12:00:00') });
});
afterEach(() => {
  vi.useRealTimers();
});

test('a named meeting to be recorded starts and opens on its page', async () => {
  const session = playMonolith('signed-in');
  const { user, address, router } = open(meetingsAddress);

  await user.click(await startLink());
  expect(await nameField()).toHaveFocus();
  expect(document.title).toBe('Start a meeting · Workspace');
  await user.keyboard('  Weekly sync ');
  expect(screen.queryByLabelText('Language spoken')).not.toBeInTheDocument();
  await user.click(recorded());
  await user.selectOptions(screen.getByLabelText('Language spoken'), 'Ukrainian');
  await user.click(start());

  expect(await screen.findByRole('heading', { name: 'Weekly sync' })).toHaveFocus();
  expect(screen.getByText('Sound is recorded, in Ukrainian')).toBeVisible();
  expect(address()).toBe(`${meetingsAddress}/${session.meet.meetings[0]?.id}`);
  expect(session.meet.starts).toEqual([
    { workspace_id: workspaceId, name: 'Weekly sync', recorded: true, language: 'uk' },
  ]);

  router.history.back();
  expect(await screen.findByRole('link', { name: 'Weekly sync' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Start a meeting' })).not.toBeInTheDocument();
});

test('a meeting needs nothing: no name, and not recorded unless chosen', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await nameField();
  expect(recorded()).not.toBeChecked();

  await user.keyboard('{Enter}');

  expect(await screen.findByRole('heading', { name: 'Meeting, Dec 20, 14:05' })).toBeVisible();
  expect(screen.getByText('It isn’t recorded')).toBeVisible();
  expect(session.meet.starts).toEqual([
    { workspace_id: workspaceId, name: null, recorded: false, language: null },
  ]);
});

test('the language is left to be detected unless it is named', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await nameField();

  await user.click(recorded());
  await user.click(start());

  expect(await screen.findByText('Sound is recorded')).toBeVisible();
  expect(session.meet.starts[0]).toMatchObject({ recorded: true, language: null });
});

test('a language chosen before the recording was given up is not sent', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await nameField();

  await user.click(recorded());
  await user.selectOptions(screen.getByLabelText('Language spoken'), 'German');
  await user.click(recorded());
  await user.click(start());

  await screen.findByText('It isn’t recorded');
  expect(session.meet.starts[0]).toMatchObject({ recorded: false, language: null });
});

test('a name is as long as Meet takes, counted as Meet counts', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await user.click(await nameField());
  await user.paste('🚀'.repeat(201));

  await user.click(start());

  expect(await nameField()).toHaveAccessibleDescription('Use 200 characters at most.');
  expect(await nameField()).toHaveFocus();
  expect(session.meet.starts).toEqual([]);

  await user.clear(await nameField());
  await user.paste('🚀'.repeat(200));
  await user.click(start());

  expect(await screen.findByRole('heading', { name: '🚀'.repeat(200) })).toBeVisible();
});

test('a name Meet refuses says why, and keeps what was typed', async () => {
  const session = playMonolith('signed-in');
  session.meet.refusedName = 'This value should not contain line breaks.';
  const { user } = open(`${meetingsAddress}/new`);
  await user.type(await nameField(), 'Weekly sync{Enter}');

  await waitFor(async () => {
    expect(await nameField()).toHaveAccessibleDescription(
      'This value should not contain line breaks.',
    );
  });
  expect(await nameField()).toHaveFocus();
  expect(await nameField()).toHaveValue('Weekly sync');
});

test.each(['unavailable', 'unreachable'] as const)(
  'when Meet is %s, the form stays and is sent again',
  async (answer) => {
    const session = playMonolith('signed-in');
    session.meet.changesAnswer = answer;
    const { user } = open(`${meetingsAddress}/new`);
    await user.type(await nameField(), 'Weekly sync{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Workspace isn’t answering. Try again.',
    );
    expect(await nameField()).toHaveValue('Weekly sync');
    session.meet.changesAnswer = 'served';
    await user.click(start());

    expect(await screen.findByRole('heading', { name: 'Weekly sync' })).toBeVisible();
  },
);

test('who may not start meetings is told so on the form’s address', async () => {
  const session = playMonolith('signed-in');
  session.makeViewer();
  open(`${meetingsAddress}/new`);

  expect(
    await screen.findByRole('heading', { name: 'You can’t start meetings here' }),
  ).toHaveFocus();
  expect(screen.queryByRole('button', { name: 'Start meeting' })).not.toBeInTheDocument();
});

test('a right taken away meanwhile is explained, and what was typed stays', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await user.type(await nameField(), 'Weekly sync');
  session.makeViewer();

  await user.click(start());

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can no longer start meetings in this workspace.',
  );
  await waitFor(() => {
    expect(screen.queryByRole('link', { name: 'Start a meeting' })).not.toBeInTheDocument();
  });
  expect(await nameField()).toHaveValue('Weekly sync');
});

test('a workspace the user was taken out of meanwhile is not here', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${meetingsAddress}/new`);
  await nameField();
  session.takeOutUser(workspaceId);

  await user.click(start());

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('a meeting is started once however often the button is pressed', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.meet.changesHeldUntil = answer.promise;
  const { user } = open(`${meetingsAddress}/new`);
  await user.type(await nameField(), 'Weekly sync{Enter}{Enter}');

  await user.click(start());
  answer.resolve();

  await screen.findByRole('heading', { name: 'Weekly sync' });
  expect(session.meet.starts).toHaveLength(1);
});

test('nothing is changed in the form while the meeting is starting', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.meet.changesHeldUntil = answer.promise;
  const { user } = open(`${meetingsAddress}/new`);
  await user.type(await nameField(), 'Weekly sync');
  await user.click(recorded());
  await user.click(start());

  await user.type(await nameField(), ' of Harbor');
  await user.click(recorded());

  expect(await nameField()).toHaveValue('Weekly sync');
  expect(recorded()).toBeChecked();
  expect(screen.getByLabelText('Language spoken')).toBeDisabled();
  answer.resolve();
  expect(await screen.findByRole('heading', { name: 'Weekly sync' })).toBeVisible();
});

test('the form can be changed again when the meeting did not start', async () => {
  const session = playMonolith('signed-in');
  session.meet.changesAnswer = 'unavailable';
  const { user } = open(`${meetingsAddress}/new`);
  await user.type(await nameField(), 'Weekly sync');
  await user.click(recorded());
  await user.click(start());
  await screen.findByRole('alert');

  await user.type(await nameField(), ' of Harbor');
  await user.selectOptions(screen.getByLabelText('Language spoken'), 'German');
  await user.click(recorded());

  expect(await nameField()).toHaveValue('Weekly sync of Harbor');
  expect(recorded()).not.toBeChecked();
});

test('an empty form closes at once, and one with a name asks first', async () => {
  playMonolith('signed-in');
  const { user, address } = open(meetingsAddress);
  await user.click(await startLink());
  await nameField();
  await user.keyboard('{Escape}');
  await waitFor(() => {
    expect(address()).toBe(meetingsAddress);
  });
  expect(await startLink()).toHaveFocus();

  await user.click(await startLink());
  await user.type(await nameField(), 'Weekly sync');
  await user.click(screen.getByRole('link', { name: 'Close the new meeting' }));
  const question = await screen.findByRole('alertdialog', { name: 'Discard what you typed?' });
  await user.click(within(question).getByRole('button', { name: 'Discard' }));

  await waitFor(() => {
    expect(address()).toBe(meetingsAddress);
  });
});
