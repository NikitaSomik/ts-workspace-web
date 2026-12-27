import { screen, waitFor, within } from '@testing-library/react';
import { expect, onTestFinished, test, vi } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { harborStudio, personal, taskOf } from '../test/played-workspaces';

const tasksAddress = `/workspaces/${harborStudio.id}/tasks`;

function today(date: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${date}T12:00:00`) });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

const groupNames = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
const group = (name: string) => screen.findByRole('region', { name });
const titlesIn = (region: HTMLElement) =>
  within(region)
    .queryAllByRole('link')
    .map((link) => link.textContent);
const row = async (title: string) => {
  const link = await screen.findByRole('link', { name: title });
  const rows = screen.getAllByRole('listitem');
  return rows.find((item) => item.contains(link)) ?? link;
};

test('tasks stand in groups by status, empty groups left out', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'Write the release notes' }),
    taskOf({ title: 'Fix the login', status: 'in_progress' }),
    taskOf({ title: 'Order a camera', status: 'completed' }),
    taskOf({ title: 'Ask the customers', status: 'in_review' }),
  ];
  open(tasksAddress);

  await group('Completed');
  await waitFor(() => {
    expect(groupNames()).toEqual(['In progress', 'In review', 'To do', 'Completed']);
  });
  expect(within(await group('In progress')).getByRole('link')).toHaveTextContent('Fix the login');
});

test('a row tells who has the task and when it is due, and says that it is late', async () => {
  today('2026-12-27');
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'Fix the login', dueDate: '2026-12-20', assigneeId: '8' }),
    taskOf({ title: 'Write the notes', dueDate: '2027-01-20' }),
    taskOf({ title: 'Clean up', assigneeId: '99' }),
  ];
  open(tasksAddress);
  await group('To do');

  const late = await row('Fix the login');
  await waitFor(() => {
    expect(late).toHaveTextContent('Jonas Weiß');
  });
  expect(late).toHaveTextContent('Overdue, Dec 20');
  const later = await row('Write the notes');
  expect(later).toHaveTextContent('No one yet');
  expect(later).toHaveTextContent('Jan 20, 2027');
  expect(later).not.toHaveTextContent('Overdue');
  const without = await row('Clean up');
  expect(without).toHaveTextContent('No date');
  expect(without).toHaveTextContent('Someone who left');
});

test('the nearest date stands first and no date last; completed ones from the newest', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'No date' }),
    taskOf({ title: 'Later', dueDate: '2027-02-01' }),
    taskOf({ title: 'Sooner', dueDate: '2027-01-01' }),
    taskOf({ title: 'Old', status: 'completed', dueDate: '2026-01-01' }),
    taskOf({ title: 'New', status: 'completed' }),
  ];
  open(tasksAddress);

  expect(titlesIn(await group('To do'))).toEqual(['Sooner', 'Later', 'No date']);
  expect(titlesIn(await group('Completed'))).toEqual(['New', 'Old']);
});

test('a group counts all its tasks and shows twenty more at a time', async () => {
  const session = playMonolith('signed-in');
  session.tasks = Array.from({ length: 45 }, (_, index) => taskOf({ title: `Task ${index}` }));
  const { user } = open(tasksAddress);

  const todo = await group('To do');
  expect(within(todo).getByText('45')).toBeVisible();
  expect(titlesIn(todo)).toHaveLength(20);

  await user.click(within(todo).getByRole('button', { name: 'Show more' }));
  await waitFor(() => {
    expect(titlesIn(todo)).toHaveLength(40);
  });
  await user.click(within(todo).getByRole('button', { name: 'Show more' }));
  await waitFor(() => {
    expect(titlesIn(todo)).toHaveLength(45);
  });
  expect(within(todo).queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  expect(new Set(titlesIn(todo)).size).toBe(45);
});

test('cancelled tasks are only counted until they are asked for', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'Buy a fax', status: 'cancelled' }),
    taskOf({ title: 'Print the wiki', status: 'cancelled' }),
  ];
  const { user, address } = open(tasksAddress);

  const show = await screen.findByRole('button', { name: 'Show cancelled (2)' });
  expect(screen.queryByText('Buy a fax')).not.toBeInTheDocument();
  expect(screen.getByText('Only cancelled tasks here')).toBeVisible();
  const ofCancelled = session.taskLists.filter((query) => query.includes('=cancelled'));
  expect(ofCancelled).toEqual([expect.stringMatching(/page\[size\]=1(&|$)/)]);
  await user.click(show);

  expect(await screen.findByText('Buy a fax')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Hide cancelled' })).toHaveFocus();
  expect(address()).toBe(`${tasksAddress}?cancelled=shown`);
  await user.click(screen.getByRole('button', { name: 'Hide cancelled' }));
  await waitFor(() => {
    expect(screen.queryByText('Buy a fax')).not.toBeInTheDocument();
  });
  expect(address()).toBe(tasksAddress);
});

test('the page says that it is loading', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  open(tasksAddress);

  expect(await screen.findByText('Loading…')).toBeVisible();
  expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();
  answer.resolve();

  expect(await screen.findByText('No tasks yet')).toBeVisible();
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
});

test('a group that fails says so in its place and is asked again', async () => {
  const session = playMonolith('signed-in');
  session.failingStatus = 'blocked';
  session.tasks = [
    taskOf({ title: 'Fix the login' }),
    taskOf({ title: 'Wait for access', status: 'blocked' }),
  ];
  const { user } = open(tasksAddress);

  expect(await screen.findByText('Fix the login')).toBeVisible();
  const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
  const blocked = await group('Blocked');
  expect(blocked).toContainElement(alert);
  expect(alert).toHaveTextContent('Workspace isn’t answering.');
  session.failingStatus = undefined;
  await user.click(within(blocked).getByRole('button', { name: 'Try again' }));

  expect(await within(blocked).findByText('Wait for access')).toBeVisible();
  expect(within(blocked).getByRole('heading')).toHaveFocus();
}, 10_000);

test('a search runs on Enter and stays in the address', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' }), taskOf({ title: 'Write the notes' })];
  const { user, address } = open(tasksAddress);
  await screen.findByText('Write the notes');
  const field = screen.getByRole('searchbox', { name: 'Search tasks' });

  await user.type(field, 'login');
  expect(screen.getByText('Write the notes')).toBeVisible();
  await user.type(field, '{Enter}');

  await waitFor(() => {
    expect(screen.queryByText('Write the notes')).not.toBeInTheDocument();
  });
  expect(await screen.findByText('Fix the login')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}?search=login`);
  expect(field).toHaveFocus();

  await user.clear(field);
  expect(await screen.findByText('Write the notes')).toBeVisible();
  expect(address()).toBe(tasksAddress);
});

test('nothing found offers to clear the filters', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user, address } = open(`${tasksAddress}?search=camera&assignee=none`);

  expect(await screen.findByText('No tasks match')).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveValue('camera');
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));

  expect(await screen.findByText('Fix the login')).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(address()).toBe(tasksAddress);
  expect(screen.getByRole('heading', { name: 'Tasks' })).toHaveFocus();
});

test('the assignee is chosen from the members', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'Hers', assigneeId: '7' }),
    taskOf({ title: 'Jonas’s', assigneeId: '8' }),
    taskOf({ title: 'Nobody’s' }),
  ];
  const { user, address } = open(tasksAddress);
  await screen.findByText('Hers');

  const assignee = screen.getByRole('combobox', { name: 'Assignee' });
  expect(
    within(assignee)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['All assignees', 'Me', 'No one yet', 'Jonas Weiß']);
  await user.selectOptions(assignee, 'Jonas Weiß');

  await waitFor(() => {
    expect(screen.queryByText('Hers')).not.toBeInTheDocument();
  });
  expect(await screen.findByText('Jonas’s')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}?assignee=8`);
});

test('an assignee of the address who has left is still named in the filter', async () => {
  playMonolith('signed-in');
  open(`${tasksAddress}?assignee=99`);

  await waitFor(() => {
    expect(screen.getByRole('combobox', { name: 'Assignee' })).toHaveDisplayValue(
      'Someone who left',
    );
  });
});

test('“My tasks” is the list of the user’s own', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [
    taskOf({ title: 'Hers', assigneeId: '7' }),
    taskOf({ title: 'Jonas’s', assigneeId: '8' }),
  ];
  const { user, address } = open(tasksAddress);
  await screen.findByText('Jonas’s');
  expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('aria-current', 'page');

  await user.click(screen.getByRole('link', { name: 'My tasks' }));

  expect(await screen.findByRole('heading', { name: 'My tasks' })).toBeVisible();
  expect(await screen.findByText('Hers')).toBeVisible();
  expect(screen.queryByText('Jonas’s')).not.toBeInTheDocument();
  expect(address()).toBe(`${tasksAddress}?assignee=me`);
  expect(screen.getByRole('link', { name: 'My tasks' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('link', { name: 'Tasks' })).not.toHaveAttribute('aria-current');
});

test('the first of the tasks shown next takes the focus', async () => {
  const session = playMonolith('signed-in');
  session.tasks = Array.from({ length: 25 }, (_, index) => taskOf({ title: `Task ${index}` }));
  const { user } = open(tasksAddress);
  const todo = await group('To do');

  await user.click(within(todo).getByRole('button', { name: 'Show more' }));

  await waitFor(() => {
    expect(within(todo).getAllByRole('link')[20]).toHaveFocus();
  });
});

test('the names of the members are missed without hiding the tasks', async () => {
  const session = playMonolith('signed-in');
  session.membersAnswer = 'unavailable';
  session.tasks = [taskOf({ title: 'Fix the login', assigneeId: '8' })];
  open(tasksAddress);

  await group('To do');
  expect(await row('Fix the login')).toHaveTextContent('Assigned');
});

test('the filter does not call one member any member when the names did not load', async () => {
  const session = playMonolith('signed-in');
  session.membersAnswer = 'unavailable';
  open(`${tasksAddress}?assignee=8`);

  expect(await screen.findByRole('combobox', { name: 'Assignee' })).toHaveDisplayValue(
    'One member',
  );
});

test('“My tasks” without tasks has no filter to clear', async () => {
  playMonolith('signed-in');
  open(`${tasksAddress}?assignee=me`);

  expect(await screen.findByText('Nothing is assigned to you')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
});

test('a user taken out of the workspace is told so at the next request', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(tasksAddress);
  await screen.findByText('No tasks yet');
  session.workspaces = [personal];

  await user.type(screen.getByRole('searchbox'), 'login{Enter}');

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('tasks that could not be added are asked for again', async () => {
  const session = playMonolith('signed-in');
  session.tasks = Array.from({ length: 25 }, (_, index) => taskOf({ title: `Task ${index}` }));
  const { user } = open(tasksAddress);
  const todo = await group('To do');
  session.failingStatus = 'todo';
  await user.click(within(todo).getByRole('button', { name: 'Show more' }));

  const again = await within(todo).findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(titlesIn(todo)).toHaveLength(20);
  session.failingStatus = undefined;
  await user.click(again);

  await waitFor(() => {
    expect(titlesIn(todo)).toHaveLength(25);
  });
}, 10_000);

test('a count of cancelled tasks that failed is asked for again', async () => {
  const session = playMonolith('signed-in');
  session.failingStatus = 'cancelled';
  session.tasks = [taskOf({ title: 'Buy a fax', status: 'cancelled' })];
  const { user } = open(tasksAddress);

  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();
  session.failingStatus = undefined;
  await user.click(again);

  expect(await screen.findByRole('button', { name: 'Show cancelled (1)' })).toBeVisible();
}, 10_000);

test('tasks added late leave the focus where the user has gone', async () => {
  const session = playMonolith('signed-in');
  session.tasks = Array.from({ length: 25 }, (_, index) => taskOf({ title: `Task ${index}` }));
  const { user } = open(tasksAddress);
  const todo = await group('To do');
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  await user.click(within(todo).getByRole('button', { name: 'Show more' }));

  await user.click(screen.getByRole('searchbox'));
  answer.resolve();

  await waitFor(() => {
    expect(titlesIn(todo)).toHaveLength(25);
  });
  expect(screen.getByRole('searchbox')).toHaveFocus();
});

test('a group asked for again once does not take the focus from a later search', async () => {
  const session = playMonolith('signed-in');
  session.failingStatus = 'blocked';
  session.tasks = [taskOf({ title: 'Wait for access', status: 'blocked' })];
  const { user } = open(tasksAddress);
  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  session.failingStatus = undefined;
  await user.click(again);
  await screen.findByText('Wait for access');
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;

  await user.type(screen.getByRole('searchbox'), 'access{Enter}');

  expect(await screen.findByText('Loading…')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  answer.resolve();
  expect(await screen.findByText('Wait for access')).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveFocus();
}, 10_000);

test('the count of hidden cancelled tasks is kept up to date', async () => {
  const session = playMonolith('signed-in');
  const { user, queryClient } = open(`${tasksAddress}?cancelled=shown`);
  await user.click(await screen.findByRole('button', { name: 'Hide cancelled' }));
  await screen.findByText('No tasks yet');
  session.tasks = [taskOf({ title: 'Buy a fax', status: 'cancelled' })];

  await queryClient.invalidateQueries();

  expect(await screen.findByRole('button', { name: 'Show cancelled (1)' })).toBeVisible();
});

test('clearing the search in “My tasks” stays there', async () => {
  const session = playMonolith('signed-in');
  session.tasks = [taskOf({ title: 'Fix the login', assigneeId: '7' })];
  const { user, address } = open(`${tasksAddress}?search=camera&assignee=me`);

  await user.click(await screen.findByRole('button', { name: 'Clear filters' }));

  expect(await screen.findByText('Fix the login')).toBeVisible();
  expect(address()).toBe(`${tasksAddress}?assignee=me`);
});

test('a group that turns out empty leaves the focus where the user has gone', async () => {
  const session = playMonolith('signed-in');
  session.failingStatus = 'blocked';
  session.tasks = [taskOf({ title: 'Fix the login' })];
  const { user } = open(tasksAddress);
  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  session.failingStatus = undefined;
  const answer = Promise.withResolvers<void>();
  session.tasksHeldUntil = answer.promise;
  await user.click(again);

  await user.click(screen.getByRole('searchbox'));
  answer.resolve();

  await waitFor(() => {
    expect(screen.queryByRole('region', { name: 'Blocked' })).not.toBeInTheDocument();
  });
  expect(screen.getByRole('searchbox')).toHaveFocus();
}, 10_000);

test('a task moved to a later page while the list is open stands where it is due now', async () => {
  const session = playMonolith('signed-in');
  const moved = taskOf({ title: 'Moved', dueDate: '2027-01-01' });
  const others = Array.from({ length: 25 }, (_, index) =>
    taskOf({ title: `Task ${index}`, dueDate: `2027-02-${String(index + 1).padStart(2, '0')}` }),
  );
  session.tasks = [moved, ...others];
  const { user } = open(tasksAddress);
  const todo = await group('To do');
  expect(titlesIn(todo)[0]).toBe('Moved');
  moved.attributes.due_date = '2027-03-01';

  await user.click(within(todo).getByRole('button', { name: 'Show more' }));

  await waitFor(() => {
    expect(titlesIn(todo).at(-1)).toBe('Moved');
  });
});
