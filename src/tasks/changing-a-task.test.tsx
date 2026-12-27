import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio, memberOf, taskOf } from '../test/played-workspaces';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;
const panel = () => screen.findByRole('region', { name: 'Task' });
const press = (name: string) =>
  within(screen.getByRole('region', { name: 'Task' })).getByRole('button', { name });
const notHere = 'This task isn’t here, or you can’t see it';
const NO_LONGER = 'You can no longer change tasks in this workspace.';
const MEANWHILE = 'Someone has changed this task meanwhile. This is how it is now.';
const UNAVAILABLE = 'Workspace isn’t answering. Try again.';

/** Opens the task and waits until its actions are there. */
async function openTask(facts: Omit<Parameters<typeof taskOf>[0], 'title'> = {}) {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login', ...facts });
  session.tasks = [login];
  const app = open(`${tasksAddress}/${login.id}`);
  await screen.findByRole('heading', { name: 'Fix the login' });
  await screen.findByRole('link', { name: 'Fix the login' });
  return { ...app, session, login };
}

const group = (name: string) => screen.findByRole('region', { name });

const buttons = async () =>
  within(await panel())
    .getAllByRole('button')
    .map((button) => button.textContent);

const assignee = async () => within(await panel()).findByRole('combobox', { name: 'Assignee' });

test('an edited task shows the new words in the panel and in the list', async () => {
  const { user, session } = await openTask({
    description: 'It fails in Safari.',
    dueDate: '2099-02-03',
  });

  await user.click(press('Edit'));
  const title = await screen.findByRole('textbox', { name: 'Title' });
  expect(title).toHaveFocus();
  expect(title).toHaveValue('Fix the login');
  expect(screen.getByLabelText('Description (optional)')).toHaveValue('It fails in Safari.');
  expect(screen.getByLabelText('Due date (optional)')).toHaveValue('2099-02-03');
  await user.type(title, ' page');
  await user.clear(screen.getByLabelText('Description (optional)'));
  await user.clear(screen.getByLabelText('Due date (optional)'));
  await user.click(press('Save'));

  expect(await screen.findByRole('heading', { name: 'Fix the login page' })).toHaveFocus();
  expect(await screen.findByRole('link', { name: 'Fix the login page' })).toBeVisible();
  expect(session.tasks[0]?.attributes).toMatchObject({ description: null, due_date: null });
});

test('editing is given up with a button, and the task stays as it was', async () => {
  const { user, session } = await openTask();
  await user.click(press('Edit'));
  await user.type(await screen.findByRole('textbox', { name: 'Title' }), ' page');

  await user.click(press('Cancel'));

  expect(await screen.findByRole('heading', { name: 'Fix the login' })).toHaveFocus();
  expect(session.changes).toEqual([]);
});

test('Escape asks before what was typed in a task is lost', async () => {
  const { user, address } = await openTask();
  await user.click(press('Edit'));
  await user.type(await screen.findByRole('textbox', { name: 'Title' }), ' page');

  await user.keyboard('{Escape}');

  await user.click(await screen.findByRole('button', { name: 'Discard' }));
  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
  expect(screen.getByRole('link', { name: 'Fix the login' })).toHaveFocus();
});

test('editing a task that is gone meanwhile says that it is not here', async () => {
  const { user, session } = await openTask();
  await user.click(press('Edit'));
  session.tasks = [];

  await user.click(press('Save'));

  expect(await screen.findByRole('heading', { name: notHere })).toHaveFocus();
  await waitFor(() => {
    expect(screen.queryByRole('link', { name: 'Fix the login' })).not.toBeInTheDocument();
  });
});

test('an edit that is refused or not answered keeps what was typed', async () => {
  const { user, session } = await openTask();
  await user.click(press('Edit'));
  const title = await screen.findByRole('textbox', { name: 'Title' });
  await user.type(title, ' page');
  session.changesAnswer = 'unavailable';
  await user.click(press('Save'));
  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);

  session.changesAnswer = 'served';
  session.makeViewer();
  await user.click(press('Save'));

  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(NO_LONGER);
  });
  expect(title).toHaveValue('Fix the login page');
});

test('a task goes from its start to its end, a button for each step', async () => {
  const { user } = await openTask();
  expect(await buttons()).toEqual(['Start', 'Cancel task', 'Edit', 'Delete']);

  await user.click(press('Start'));
  expect(within(await group('In progress')).getByRole('link')).toHaveTextContent('Fix the login');
  expect(await buttons()).toEqual(['Submit for review', 'Block', 'Cancel task', 'Edit', 'Delete']);
  expect(within(await panel()).getByRole('status')).toHaveFocus();
  expect(within(await panel()).getByRole('status')).toHaveTextContent('In progress');

  await user.click(press('Submit for review'));
  await group('In review');
  expect(await buttons()).toEqual(['Complete', 'Request changes', 'Cancel task', 'Edit', 'Delete']);

  await user.click(press('Request changes'));
  await group('In progress');
  await user.click(press('Submit for review'));
  await group('In review');
  await user.click(press('Complete'));
  await group('Completed');
  expect(await buttons()).toEqual(['Edit', 'Delete']);
  expect(within(await panel()).queryByRole('combobox')).not.toBeInTheDocument();
});

test('a task is blocked with a reason, and unblocked', async () => {
  const { user } = await openTask({ status: 'in_progress' });

  await user.click(press('Block'));
  expect(screen.getByLabelText('What is it waiting for?')).toHaveFocus();
  await user.keyboard('Waiting for the keys');
  await user.click(press('Block'));

  expect(await screen.findByRole('heading', { name: 'Why it’s blocked' })).toBeVisible();
  expect(screen.getByText('Waiting for the keys')).toBeVisible();
  expect(within(await panel()).getByRole('status')).toHaveFocus();

  await user.click(press('Unblock'));
  await screen.findByRole('region', { name: 'In progress' });
  expect(screen.queryByText('Waiting for the keys')).not.toBeInTheDocument();
});

test('a task is cancelled with a reason, after a warning that it is for good', async () => {
  const { user } = await openTask();

  await user.click(press('Cancel task'));
  expect(screen.getByText('A cancelled task can’t be brought back.')).toBeVisible();
  await user.type(screen.getByLabelText('Why is it cancelled?'), 'It is 2026');
  await user.click(press('Cancel task'));

  expect(await screen.findByRole('heading', { name: 'Why it was cancelled' })).toBeVisible();
  expect(await screen.findByRole('button', { name: 'Show cancelled (1)' })).toBeVisible();
  expect(await buttons()).toEqual(['Edit', 'Delete']);
});

test('a task that is not to be cancelled after all is left alone', async () => {
  const { user, session } = await openTask();
  await user.click(press('Cancel task'));
  expect(await buttons()).toEqual(['Cancel task', 'Keep task']);

  await user.click(press('Keep task'));

  expect(press('Cancel task')).toHaveFocus();
  expect(screen.queryByLabelText('Why is it cancelled?')).not.toBeInTheDocument();
  expect(session.changes).toEqual([]);
});

test.each(['  ', ' ab ', 'é'.repeat(501)])(
  'the reason “%.5s” is refused at once',
  async (reason) => {
    const { user, session } = await openTask({ status: 'in_progress' });
    await user.click(press('Block'));
    await user.paste(reason);

    await user.click(press('Block'));

    const field = screen.getByLabelText('What is it waiting for?');
    expect(field).toHaveAccessibleDescription('Use from 3 to 500 characters.');
    expect(field).toHaveFocus();
    expect(session.changes).toEqual([]);
  },
);

test('a reason the monolith refuses says why, and stays to be corrected', async () => {
  const { user, session } = await openTask({ status: 'in_progress' });
  session.refusedField = { pointer: '/reason', detail: 'This value is not allowed.' };
  await user.click(press('Block'));
  await user.keyboard('Waiting for the keys');

  await user.click(press('Block'));

  const field = screen.getByLabelText('What is it waiting for?');
  await waitFor(() => {
    expect(field).toHaveAccessibleDescription('This value is not allowed.');
  });
  expect(field).toHaveFocus();
  expect(field).toHaveValue('Waiting for the keys');
});

test('a reason that is not answered stays, and is sent again', async () => {
  const { user, session } = await openTask({ status: 'in_progress' });
  session.changesAnswer = 'unreachable';
  await user.click(press('Block'));
  await user.keyboard('Waiting for the keys');
  await user.click(press('Block'));
  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);

  session.changesAnswer = 'served';
  await user.click(press('Block'));

  expect(await screen.findByRole('heading', { name: 'Why it’s blocked' })).toBeVisible();
});

test('a typed reason is asked about before another task is opened', async () => {
  const { user, address, login } = await openTask({ status: 'in_progress' });
  await user.click(press('Block'));
  await user.keyboard('Waiting for the keys');

  await user.click(screen.getByRole('link', { name: 'Close task' }));

  expect(await screen.findByRole('alertdialog')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}/${login.id}`);
});

test('a step someone else has taken already is explained, with the task as it is', async () => {
  const { user, session, login } = await openTask({ status: 'in_review' });
  session.change(login.id, { status: 'completed' });

  await user.click(press('Request changes'));

  expect(await screen.findByRole('alert')).toHaveTextContent(MEANWHILE);
  expect(within(await panel()).getByRole('status')).toHaveTextContent('Completed');
  expect(within(await panel()).getByRole('status')).toHaveFocus();
  expect(await buttons()).toEqual(['Edit', 'Delete']);
  expect(await screen.findByRole('region', { name: 'Completed' })).toBeVisible();
});

test('a step refused as late is not explained by an old state when the new one does not come', async () => {
  const { user, session, login } = await openTask();
  session.change(login.id, { status: 'completed' });
  session.taskAnswer = 'unavailable';

  await user.click(press('Start'));

  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
  session.taskAnswer = 'served';
  await user.click(press('Start'));
  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(MEANWHILE);
  });
  expect(within(await panel()).getByRole('status')).toHaveTextContent('Completed');
});

test.each([
  { refusal: 'late', words: MEANWHILE },
  { refusal: 'not allowed', words: NO_LONGER },
])(
  'a reason sent when it is $refusal is explained, and its form goes',
  async ({ refusal, words }) => {
    const { user, session, login } = await openTask({ status: 'in_progress' });
    await user.click(press('Block'));
    await user.keyboard('Waiting for the keys');
    if (refusal === 'late') {
      session.change(login.id, { status: 'in_review' });
    } else {
      session.makeViewer();
    }

    await user.click(press('Block'));

    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    expect(screen.queryByLabelText('What is it waiting for?')).not.toBeInTheDocument();
    expect(within(await panel()).getByRole('status')).toHaveFocus();
  },
);

test.each([
  { opens: 'Cancel task', sends: 'Cancel task', givesUp: 'Keep task' },
  { opens: 'Edit', sends: 'Save', givesUp: 'Cancel' },
])('“$givesUp” cannot be pressed once “$sends” is', async ({ opens, sends, givesUp }) => {
  const { user, session } = await openTask();
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  await user.click(press(opens));
  await user.keyboard(' It is 2026');

  await user.click(press(sends));

  expect(press(givesUp)).toHaveAttribute('aria-disabled', 'true');
  answer.resolve();
  await waitFor(async () => {
    expect(await buttons()).toContain('Edit');
  });
});

test.each(['a step', 'the assignee'])('%s being sent holds back an edit', async (change) => {
  const { user, session } = await openTask();
  const select = await assignee();
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  session.changesAnswer = 'unavailable';

  if (change === 'a step') {
    await user.click(press('Start'));
  } else {
    await user.selectOptions(select, 'Jonas Weiß');
  }
  expect(press('Edit')).toHaveAttribute('aria-disabled', 'true');
  answer.resolve();

  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
  expect(press('Edit')).not.toHaveAttribute('aria-disabled', 'true');
});

test('members that do not load are said so, and asked for again', async () => {
  const session = playMonolith('signed-in');
  session.membersAnswer = 'unavailable';
  const login = taskOf({ title: 'Fix the login', assigneeId: '8' });
  session.tasks = [login];
  const { user } = open(`${tasksAddress}/${login.id}`);

  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(within(await panel()).getByText('Assigned')).toBeVisible();
  session.membersAnswer = 'served';
  await user.click(again);

  expect(await assignee()).toHaveDisplayValue('Jonas Weiß');
}, 10_000);

test('a right taken away is explained, and the buttons go', async () => {
  const { user, session } = await openTask();
  session.makeViewer();

  await user.click(press('Start'));

  expect(await screen.findByRole('alert')).toHaveTextContent(NO_LONGER);
  expect(within(await panel()).queryAllByRole('button')).toEqual([]);
  expect(within(await panel()).queryByRole('combobox')).not.toBeInTheDocument();
});

test('a task that is gone when a button is pressed is not here', async () => {
  const { user, session } = await openTask();
  session.tasks = [];

  await user.click(press('Start'));

  expect(await screen.findByRole('heading', { name: notHere })).toHaveFocus();
});

test('a step that is not answered is explained, and the same button is there', async () => {
  const { user, session } = await openTask();
  session.changesAnswer = 'unavailable';

  await user.click(press('Start'));

  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
  expect(press('Start')).toHaveFocus();
  session.changesAnswer = 'served';
  await user.click(press('Start'));
  expect(await screen.findByRole('region', { name: 'In progress' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('a viewer sees the task without a way to change it', async () => {
  const session = playMonolith('signed-in');
  session.makeViewer();
  const login = taskOf({ title: 'Fix the login', assigneeId: '8' });
  session.tasks = [login];
  open(`${tasksAddress}/${login.id}`);

  expect(await within(await panel()).findByText('Jonas Weiß')).toBeVisible();
  expect(within(await panel()).queryAllByRole('button')).toEqual([]);
  expect(within(await panel()).queryByRole('combobox')).not.toBeInTheDocument();
});

test('a task is given to someone who can work on it, and taken back', async () => {
  const session = playMonolith('signed-in');
  session.members = [...session.members, memberOf(harborStudio.id, '9', 'Zoë Lefèvre', 'viewer')];
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  const { user } = open(`${tasksAddress}/${login.id}`);
  const select = await assignee();
  expect(
    within(select)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['No one yet', 'Marta Müller', 'Jonas Weiß']);
  const row = await screen.findByRole('listitem');

  await user.selectOptions(select, 'Jonas Weiß');
  await waitFor(() => {
    expect(row).toHaveTextContent('Jonas Weiß');
  });
  expect(select).toHaveDisplayValue('Jonas Weiß');
  expect(select).toHaveFocus();

  await user.selectOptions(select, 'No one yet');
  await waitFor(() => {
    expect(row).toHaveTextContent('No one yet');
  });
  expect(session.changes).toEqual(['PUT assignee', 'DELETE assignee']);
});

test('an assignee who has left is still named so until another is chosen', async () => {
  await openTask({ assigneeId: '99' });

  expect(await assignee()).toHaveDisplayValue('Someone who left');
});

test('an assignee who can no longer work here is refused, and the previous one stays', async () => {
  const { user, session } = await openTask({ assigneeId: '7' });
  const select = await assignee();
  session.members = [
    memberOf(harborStudio.id, '7', 'Marta Müller'),
    memberOf(harborStudio.id, '8', 'Jonas Weiß', 'viewer'),
  ];

  await user.selectOptions(select, 'Jonas Weiß');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'They can no longer work on tasks here. Choose someone else.',
  );
  expect(select).toHaveDisplayValue('Marta Müller');
  await waitFor(() => {
    expect(within(select).queryByRole('option', { name: 'Jonas Weiß' })).not.toBeInTheDocument();
  });
});

test.each([
  { refusal: 'finished meanwhile', words: MEANWHILE },
  { refusal: 'not allowed', words: NO_LONGER },
  { refusal: 'not answered', words: UNAVAILABLE },
])('a choice of the assignee that is $refusal is explained', async ({ refusal, words }) => {
  const { user, session, login } = await openTask({ assigneeId: '7' });
  const select = await assignee();
  if (refusal === 'finished meanwhile') {
    session.change(login.id, { status: 'cancelled' });
  } else if (refusal === 'not allowed') {
    session.makeViewer();
  } else {
    session.changesAnswer = 'unavailable';
  }

  await user.selectOptions(select, 'Jonas Weiß');

  expect(await screen.findByRole('alert')).toHaveTextContent(words);
  const task = within(await panel());
  if (refusal === 'not answered') {
    expect(task.getByRole('combobox')).toHaveDisplayValue('Marta Müller');
  } else {
    expect(task.queryByRole('combobox')).not.toBeInTheDocument();
    expect(task.getByText('Marta Müller')).toBeVisible();
    expect(task.getByText('Marta Müller')).toHaveFocus();
  }
});

test('the assignee chosen last is the one that stays', async () => {
  const { user, session } = await openTask();
  const select = await assignee();
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;

  await user.selectOptions(select, 'Jonas Weiß');
  await user.selectOptions(select, 'Marta Müller');
  expect(select).toHaveDisplayValue('Marta Müller');
  answer.resolve();

  await waitFor(() => {
    expect(session.changes).toHaveLength(2);
  });
  await waitFor(() => {
    expect(within(select.closest('section') ?? select).queryByText('Saving…')).toBeNull();
  });
  expect(select).toHaveDisplayValue('Marta Müller');
  expect(session.tasks[0]?.relationships.assignee.data?.id).toBe('7');
});
