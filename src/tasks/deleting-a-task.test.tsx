import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio, taskOf } from '../test/played-workspaces';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;
const panel = () => screen.findByRole('region', { name: 'Task' });
const question = () => screen.findByRole('alertdialog', { name: 'Delete this task?' });
const UNAVAILABLE = 'Workspace isn’t answering. Try again.';

/** Opens the task beside a filtered list and waits until its actions are there. */
async function openTask() {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login, taskOf({ title: 'Write the release notes' })];
  const app = open(`${tasksAddress}/${login.id}?assignee=none`);
  await screen.findByRole('heading', { name: 'Fix the login' });
  await screen.findByRole('link', { name: 'Fix the login' });
  const deleteButton = await within(await panel()).findByRole('button', { name: 'Delete' });
  return { ...app, session, login, deleteButton };
}

test('an owner deletes a task after a question, and the list goes on without it', async () => {
  const { user, session, address, login, deleteButton } = await openTask();

  await user.click(deleteButton);
  const asked = await question();
  expect(asked).toHaveTextContent(
    '“Fix the login” can’t be brought back. If it’s no longer needed, cancel it instead.',
  );
  await user.click(within(asked).getByRole('button', { name: 'Delete task' }));

  await waitFor(() => {
    expect(address()).toBe(`${tasksAddress}?assignee=none`);
  });
  expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Fix the login' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Write the release notes' })).toBeVisible();
  expect(await screen.findByRole('status')).toHaveTextContent('“Fix the login” is deleted.');
  expect(screen.getByRole('heading', { name: 'Tasks' })).toHaveFocus();
  expect(session.changes).toEqual([`DELETE ${login.id}`]);
});

test('Back after a deletion does not lead to the deleted task', async () => {
  const session = playMonolith('signed-in');
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  const { user, address, router } = open(tasksAddress);
  await user.click(await screen.findByRole('link', { name: 'Fix the login' }));
  await user.click(await within(await panel()).findByRole('button', { name: 'Delete' }));
  await user.click(within(await question()).getByRole('button', { name: 'Delete task' }));
  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });

  router.history.back();

  await waitFor(() => {
    expect(address()).toBe(tasksAddress);
  });
  expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
});

test('the word about a deleted task goes when the user moves on', async () => {
  const { user, deleteButton } = await openTask();
  await user.click(deleteButton);
  await user.click(within(await question()).getByRole('button', { name: 'Delete task' }));
  expect(await screen.findByRole('status')).toHaveTextContent('“Fix the login” is deleted.');

  await user.click(screen.getByRole('link', { name: 'Write the release notes' }));

  await screen.findByRole('heading', { name: 'Write the release notes' });
  expect(screen.queryByText('“Fix the login” is deleted.')).not.toBeInTheDocument();

  await user.keyboard('{Escape}');
  await screen.findByRole('heading', { name: 'Tasks' });
  await waitFor(() => {
    expect(screen.queryByRole('region', { name: 'Task' })).not.toBeInTheDocument();
  });
  expect(screen.queryByText('“Fix the login” is deleted.')).not.toBeInTheDocument();
});

test.each(['Keep task', '{Escape}'])(
  'a task kept after the question is left alone (%s)',
  async (answer) => {
    const { user, session, deleteButton } = await openTask();
    await user.click(deleteButton);
    const asked = await question();
    // The question takes the focus as it opens; a key pressed before that is the panel's.
    await waitFor(() => {
      expect(within(asked).getByRole('button', { name: 'Keep task' })).toHaveFocus();
    });

    if (answer === '{Escape}') {
      await user.keyboard(answer);
    } else {
      await user.click(within(asked).getByRole('button', { name: answer }));
    }

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(deleteButton).toHaveFocus();
    });
    expect(await panel()).toBeVisible();
    expect(session.changes).toEqual([]);
  },
);

test.each([
  ['a member', 'makeMember'],
  ['a viewer', 'makeViewer'],
] as const)('%s has no way to delete a task', async (_, demote) => {
  const session = playMonolith('signed-in');
  session[demote]();
  const login = taskOf({ title: 'Fix the login' });
  session.tasks = [login];
  open(`${tasksAddress}/${login.id}`);

  await screen.findByRole('heading', { name: 'Fix the login' });

  expect(within(await panel()).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});

test('a task someone else has deleted meanwhile counts as deleted', async () => {
  const { user, session, address, deleteButton } = await openTask();
  session.tasks = session.tasks.slice(1);

  await user.click(deleteButton);
  await user.click(within(await question()).getByRole('button', { name: 'Delete task' }));

  await waitFor(() => {
    expect(address()).toBe(`${tasksAddress}?assignee=none`);
  });
  expect(screen.queryByRole('link', { name: 'Fix the login' })).not.toBeInTheDocument();
  expect(await screen.findByRole('status')).toHaveTextContent('“Fix the login” is deleted.');
});

test('a right to delete taken away is explained, and the button goes', async () => {
  const { user, session, deleteButton } = await openTask();
  session.makeMember();

  await user.click(deleteButton);
  await user.click(within(await question()).getByRole('button', { name: 'Delete task' }));

  expect(await within(await panel()).findByRole('alert')).toHaveTextContent(
    'You can no longer delete tasks in this workspace.',
  );
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  await waitFor(() => {
    expect(
      within(screen.getByRole('region', { name: 'Task' })).queryByRole('button', {
        name: 'Delete',
      }),
    ).not.toBeInTheDocument();
  });
  expect(within(await panel()).getByRole('button', { name: 'Edit' })).toBeVisible();
  expect(session.tasks.map(({ attributes }) => attributes.title)).toContain('Fix the login');
});

test.each(['unreachable', 'unavailable'] as const)(
  'a deletion that is not answered (%s) keeps the question open, to be sent again',
  async (failure) => {
    const { user, session, address, deleteButton } = await openTask();
    session.changesAnswer = failure;
    await user.click(deleteButton);
    const asked = await question();

    await user.click(within(asked).getByRole('button', { name: 'Delete task' }));

    expect(await within(asked).findByRole('alert')).toHaveTextContent(UNAVAILABLE);
    session.changesAnswer = 'served';
    await user.click(within(asked).getByRole('button', { name: 'Delete task' }));
    await waitFor(() => {
      expect(address()).toBe(`${tasksAddress}?assignee=none`);
    });
  },
);

test('a deletion being sent can be neither sent again nor given up', async () => {
  const { user, session, deleteButton } = await openTask();
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  await user.click(deleteButton);
  const asked = await question();

  await user.click(within(asked).getByRole('button', { name: 'Delete task' }));

  expect(within(asked).getByRole('button', { name: 'Delete task' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(within(asked).getByRole('button', { name: 'Keep task' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await user.keyboard('{Escape}');
  expect(asked).toBeVisible();
  answer.resolve();
  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
  expect(session.changes).toHaveLength(1);
});

test('a task out of reach because the user has left its workspace is not called deleted', async () => {
  const { user, session, deleteButton } = await openTask();
  session.workspaces = session.workspaces.filter(({ id }) => id !== harborStudio.id);

  await user.click(deleteButton);
  await user.click(within(await question()).getByRole('button', { name: 'Delete task' }));

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
  expect(screen.queryByText('“Fix the login” is deleted.')).not.toBeInTheDocument();
});
