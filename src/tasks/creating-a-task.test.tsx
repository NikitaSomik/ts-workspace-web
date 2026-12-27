import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { jonas, playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio, taskOf } from '../test/played-workspaces';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;
const newTask = () => screen.findByRole('link', { name: 'New task' });
const form = () => screen.findByRole('region', { name: 'New task' });
const create = () => screen.getByRole('button', { name: 'Create task' });
const titleField = () => screen.findByRole('textbox', { name: 'Title' });

test('a new task opens beside the list, even when the filter leaves it out', async () => {
  const session = playMonolith('signed-in');
  const { user, address } = open(`${tasksAddress}?assignee=8`);

  await user.click(await newTask());
  expect(await titleField()).toHaveFocus();
  expect(address()).toBe(`${tasksAddress}/new?assignee=8`);
  expect(document.title).toBe('New task · Workspace');
  await user.keyboard('  Fix the login ');
  await user.type(screen.getByLabelText('Description (optional)'), 'It fails in Safari.');
  await user.type(screen.getByLabelText('Due date (optional)'), '2099-02-03');
  await user.click(create());

  const task = await screen.findByRole('region', { name: 'Task' });
  expect(within(task).getByRole('heading', { name: 'Fix the login' })).toHaveFocus();
  expect(within(task).getByText('It fails in Safari.')).toBeVisible();
  expect(within(task).getByText('Feb 3, 2099')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}/${session.tasks[0]?.id}?assignee=8`);
  expect(screen.getByText('No tasks match')).toBeVisible();
});

test('a new task appears in the list, with nothing but a title', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Order a camera' })];
  const { user } = open(tasksAddress);
  await user.click(await newTask());

  await user.type(await titleField(), 'Fix the login{Enter}');

  expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(session.tasks[1]?.attributes).toMatchObject({ description: null, due_date: null });
  expect(session.changes).toEqual(['POST tasks']);
});

test('who may not work on tasks is offered no new task, by a link neither', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  session.makeViewer();
  open(`${tasksAddress}/new`);

  const refusal = await screen.findByRole('heading', { name: 'You can’t create tasks here' });
  expect(refusal).toHaveFocus();
  expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'New task' })).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
});

test.each([
  { title: ' ', description: '', refused: 'Title', reason: 'Enter a title.' },
  {
    title: 'é'.repeat(256),
    description: '',
    refused: 'Title',
    reason: 'Use 255 characters at most.',
  },
  {
    title: 'Fix the login',
    description: 'ab',
    refused: 'Description (optional)',
    reason: 'Use from 3 to 2000 characters, or leave it empty.',
  },
  {
    title: 'Fix the login',
    description: 'é'.repeat(2001),
    refused: 'Description (optional)',
    reason: 'Use from 3 to 2000 characters, or leave it empty.',
  },
])('$reason is said before the request ($refused)', async (typed) => {
  const session = playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);

  await user.click(await titleField());
  await user.paste(typed.title);
  await user.click(screen.getByLabelText('Description (optional)'));
  await user.paste(typed.description);
  await user.click(create());

  const refused = screen.getByLabelText(typed.refused);
  expect(refused).toHaveAccessibleDescription(typed.reason);
  expect(refused).toHaveFocus();
  expect(session.changes).toEqual([]);
});

test('the longest title and description are accepted, counted as the monolith does', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);

  await user.click(await titleField());
  await user.paste('🚀'.repeat(255));
  await user.click(screen.getByLabelText('Description (optional)'));
  await user.paste('🚀'.repeat(2000));
  await user.click(create());

  await screen.findByRole('region', { name: 'Task' });
  expect(session.tasks).toHaveLength(1);
});

test('a field the monolith refuses says why, and keeps what was typed', async () => {
  const session = playMonolith('signed-in');
  session.refusedField = { pointer: '/due_date', detail: 'This value is not a valid date.' };
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');
  await user.type(screen.getByLabelText('Due date (optional)'), '2099-02-03');

  await user.click(create());

  const due = screen.getByLabelText('Due date (optional)');
  await waitFor(() => {
    expect(due).toHaveAccessibleDescription('This value is not a valid date.');
  });
  expect(due).toHaveFocus();
  expect(await titleField()).toHaveValue('Fix the login');
});

test.each(['unavailable', 'unreachable'] as const)(
  'when the monolith is %s, the form stays and is sent again',
  async (answer) => {
    const session = playMonolith('signed-in');
    session.changesAnswer = answer;
    const { user } = open(`${tasksAddress}/new`);
    await user.type(await titleField(), 'Fix the login{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Workspace isn’t answering. Try again.',
    );
    expect(await titleField()).toHaveValue('Fix the login');
    session.changesAnswer = 'served';
    await user.click(create());

    expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  },
);

test('a right taken away meanwhile is explained, and what was typed stays', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');
  session.makeViewer();

  await user.click(create());

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can no longer change tasks in this workspace.',
  );
  await waitFor(() => {
    expect(screen.queryByRole('link', { name: 'New task' })).not.toBeInTheDocument();
  });
  expect(await titleField()).toHaveValue('Fix the login');
});

test('a workspace the user has left meanwhile is not here', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');
  session.workspaces = [];

  await user.click(create());

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('a task is sent once however often the button is pressed', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login{Enter}{Enter}');

  await user.click(create());
  answer.resolve();

  await screen.findByRole('region', { name: 'Task' });
  expect(session.tasks).toHaveLength(1);
});

test('an empty form closes at once and leads back to what opened it', async () => {
  playMonolith('signed-in');
  const { user, address } = open(tasksAddress);
  await user.click(await newTask());
  await form();

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
  expect(await newTask()).toHaveFocus();
  expect(document.title).toBe('Tasks · Workspace');
});

test('a form with something typed asks before it is closed', async () => {
  playMonolith('signed-in');
  const { user, address } = open(tasksAddress);
  await user.click(await newTask());
  await user.type(await titleField(), 'Fix the login');

  await user.keyboard('{Escape}');
  const question = await screen.findByRole('alertdialog', { name: 'Discard what you typed?' });
  await user.click(within(question).getByRole('button', { name: 'Keep editing' }));
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
  expect(address()).toBe(`${tasksAddress}/new`);
  expect(await titleField()).toHaveValue('Fix the login');
  expect(await titleField()).toHaveFocus();

  await user.click(screen.getByRole('link', { name: 'Close new task' }));
  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
  expect(screen.queryByRole('region', { name: 'New task' })).not.toBeInTheDocument();
  expect(await newTask()).toHaveFocus();
});

test('leaving while the task is being sent does not promise that it is lost', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  const { user, address } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login{Enter}');

  await user.keyboard('{Escape}');
  const question = await screen.findByRole('alertdialog', {
    name: 'Leave while it’s being saved?',
  });
  expect(question).toHaveAccessibleDescription('It may be saved after you leave.');
  await user.click(within(question).getByRole('button', { name: 'Leave' }));
  answer.resolve();

  expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  expect(address()).toBe(tasksAddress);
});

test('signing out is not held up by a form with something typed', async () => {
  playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');

  await user.click(screen.getByRole('button', { name: 'Marta Müller' }));
  await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('who is given the right meanwhile gets the form', async () => {
  const session = playMonolith('signed-in');
  const { workspaces } = session;
  session.makeViewer();
  const { queryClient } = open(`${tasksAddress}/new`);
  await screen.findByRole('heading', { name: 'You can’t create tasks here' });

  session.workspaces = workspaces;
  await queryClient.invalidateQueries({ queryKey: ['workspaces'], exact: true });

  expect(await titleField()).toBeVisible();
});

test('a form with something typed stays while the filter changes', async () => {
  playMonolith('signed-in');
  const { user, address } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');

  await user.type(screen.getByRole('searchbox'), 'camera{Enter}');

  await waitFor(() => {
    expect(address()).toBe(`${tasksAddress}/new?search=camera`);
  });
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(await titleField()).toHaveValue('Fix the login');
});

test('the end of the session is not held up by a form with something typed', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');
  session.access = 'expired';
  session.refresh = 'expired';

  await user.click(create());

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('another user who signs in elsewhere is not shown what was typed', async () => {
  const session = playMonolith('signed-in');
  const { user, queryClient } = open(`${tasksAddress}/new`);
  await user.type(await titleField(), 'Fix the login');
  session.user = jonas;

  await queryClient.invalidateQueries({ queryKey: ['profile'] });

  await waitFor(async () => {
    expect(await titleField()).toHaveValue('');
  });
});
