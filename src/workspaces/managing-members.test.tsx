import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { pressAndAnswerBeforeDrawn } from '../test/answer-before-drawn';
import { playMonolith } from '../test/monolith';
import { homePage, open } from '../test/open';
import { harborStudio, memberOf, personal, taskOf } from '../test/played-workspaces';

const membersAddress = `/workspaces/${harborStudio.id}/members`;
const UNAVAILABLE = 'Workspace isn’t answering. Try again.';
const OUT_OF_REACH = 'This page isn’t here, or you can’t see it';

const row = async (name: string) => {
  const found = (await screen.findAllByRole('listitem')).find((item) =>
    item.textContent.includes(name),
  );
  if (found === undefined) {
    throw new Error(`No row of ${name}`);
  }
  return found;
};
const question = (name: string) => screen.findByRole('alertdialog', { name });
const noQuestion = () =>
  waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
const roleOfJonas = () => screen.findByRole('combobox', { name: 'Role of Jonas Weiß' });
const title = () => screen.getByRole('heading', { name: 'Members' });

type Session = ReturnType<typeof playMonolith>;

function makeJonasViewer(session: Session) {
  session.takeOut('8');
  session.members = [...session.members, memberOf(harborStudio.id, '8', 'Jonas Weiß', 'viewer')];
}

/** What a member of a workspace of Jonas sees. */
function makeMartaMember(session: Session) {
  session.makeMember();
  session.members = [
    memberOf(harborStudio.id, '7', 'Marta Müller'),
    memberOf(harborStudio.id, '8', 'Jonas Weiß', 'owner'),
  ];
}

/** Opens the members of Harbor Studio, which Marta owns and Jonas is a member of. */
async function openMembers(prepare?: (session: Session) => void) {
  const session = playMonolith('signed-in');
  prepare?.(session);
  const app = open(membersAddress);
  await screen.findAllByRole('listitem');
  return { ...app, session };
}

test('the members are a step away from the tasks', async () => {
  playMonolith('signed-in');
  const { user, address } = open(`/workspaces/${harborStudio.id}/tasks`);

  await user.click(await screen.findByRole('link', { name: 'Members' }));

  expect(await screen.findByRole('heading', { name: 'Members' })).toHaveFocus();
  expect(address()).toBe(membersAddress);
});

test('an owner sees who is in the workspace, their emails and what each may change', async () => {
  await openMembers();

  const marta = await row('Marta Müller');
  expect(marta).toHaveTextContent('You');
  expect(marta).toHaveTextContent('marta@example.com');
  expect(marta).toHaveTextContent('Joined Dec 1, 2026');
  expect(marta).toHaveTextContent('Owner');
  expect(within(marta).queryByRole('combobox')).not.toBeInTheDocument();
  expect(within(marta).getByRole('button', { name: 'Leave workspace' })).toBeVisible();
  const jonas = await row('Jonas Weiß');
  expect(jonas).not.toHaveTextContent('You');
  expect(jonas).toHaveTextContent('jonas@example.com');
  expect(await roleOfJonas()).toHaveValue('member');
  expect(within(jonas).getByRole('button', { name: 'Remove Jonas Weiß' })).toBeVisible();
});

test.each([
  ['a member', 'makeMember'],
  ['a viewer', 'makeViewer'],
] as const)('%s sees the members and changes only their own stay', async (_, demote) => {
  await openMembers((session) => {
    session[demote]();
  });

  const jonas = await row('Jonas Weiß');
  expect(jonas).toHaveTextContent('Member');
  expect(jonas).not.toHaveTextContent('@');
  expect(await row('Marta Müller')).toHaveTextContent('marta@example.com');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Leave workspace' })).toBeVisible();
});

test('someone alone in a workspace has no way to leave it', async () => {
  await openMembers((session) => {
    session.takeOut('8');
  });

  expect(await row('Marta Müller')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Leave workspace' })).not.toBeInTheDocument();
});

test('a member whose account is gone is shown without a name', async () => {
  await openMembers((session) => {
    session.members = [...session.members, memberOf(harborStudio.id, '9')];
  });

  expect(await row('Someone who left')).toBeVisible();
});

test('the page says that the members are loading', async () => {
  const session = playMonolith('signed-in');
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  session.membersHeldUntil = until;
  open(membersAddress);

  expect(await screen.findByRole('heading', { name: 'Members' })).toBeVisible();
  expect(await screen.findByText('Loading…')).toBeVisible();
  release();

  expect(await row('Jonas Weiß')).toBeVisible();
  expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
});

test('members that were not answered are asked for again', async () => {
  const session = playMonolith('signed-in');
  session.membersAnswer = 'unavailable';
  const { user } = open(membersAddress);
  const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });

  session.membersAnswer = 'served';
  await user.click(retry);

  expect(await row('Jonas Weiß')).toBeVisible();
});

test('a viewer is made a member at once', async () => {
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  const { user, session } = await openMembers((played) => {
    played.takeOut('8');
    played.members = [...played.members, memberOf(harborStudio.id, '8', 'Jonas Weiß', 'viewer')];
    played.changesHeldUntil = until;
  });

  await user.selectOptions(await roleOfJonas(), 'Member');

  expect(await screen.findByText('Saving…')).toBeVisible();
  expect(await roleOfJonas()).toHaveValue('member');
  release();
  await waitFor(() => {
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument();
  });
  expect(await roleOfJonas()).toHaveValue('member');
  expect(session.changes).toEqual(['PUT 8']);
});

test('a role is not chosen again while the last one is saved, so its failure is not lost', async () => {
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  const { user, session } = await openMembers((played) => {
    makeJonasViewer(played);
    played.changesHeldUntil = until;
    played.changesAnswer = 'unavailable';
  });
  await user.selectOptions(await roleOfJonas(), 'Member');
  await user.selectOptions(await roleOfJonas(), 'Owner');

  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(await screen.findByText('Saving…')).toBeVisible();
  release();
  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
  expect(await roleOfJonas()).toHaveValue('viewer');
  expect(session.changes).toEqual(['PUT 8']);
});

test('a member is made a viewer after a question, and their tasks lose them', async () => {
  const login = taskOf({ title: 'Fix the login', assigneeId: '8' });
  const { user } = await openMembers((session) => {
    session.tasks = [login];
  });
  await user.click(screen.getByRole('link', { name: 'Tasks' }));
  expect(await screen.findByText('Jonas Weiß', { ignore: 'option' })).toBeVisible();
  await user.click(screen.getByRole('link', { name: 'Members' }));

  await user.selectOptions(await roleOfJonas(), 'Viewer');
  const asked = await question('Make Jonas Weiß a viewer?');
  expect(asked).toHaveTextContent(
    'They’ll only be able to look. Their unfinished tasks will have no assignee.',
  );
  await user.click(within(asked).getByRole('button', { name: 'Make viewer' }));

  await noQuestion();
  expect(await roleOfJonas()).toHaveValue('viewer');
  await user.click(screen.getByRole('link', { name: 'Tasks' }));
  expect(await screen.findByRole('link', { name: 'Fix the login' })).toBeVisible();
  await waitFor(() => {
    expect(screen.queryByText('Jonas Weiß', { ignore: 'option' })).not.toBeInTheDocument();
  });
});

test('a member is made an owner after a question', async () => {
  const { user } = await openMembers();

  await user.selectOptions(await roleOfJonas(), 'Owner');
  const asked = await question('Make Jonas Weiß an owner?');
  expect(asked).toHaveTextContent('can remove anyone, you included');
  await user.click(within(asked).getByRole('button', { name: 'Make owner' }));

  await noQuestion();
  expect(await roleOfJonas()).toHaveValue('owner');
});

test.each(['Keep role', '{Escape}'])(
  'a role kept after the question stays (%s)',
  async (answer) => {
    const { user, session } = await openMembers();
    await user.selectOptions(await roleOfJonas(), 'Viewer');
    const asked = await question('Make Jonas Weiß a viewer?');
    await waitFor(() => {
      expect(within(asked).getByRole('button', { name: 'Keep role' })).toHaveFocus();
    });

    if (answer === '{Escape}') {
      await user.keyboard(answer);
    } else {
      await user.click(within(asked).getByRole('button', { name: answer }));
    }

    await noQuestion();
    expect(await roleOfJonas()).toHaveValue('member');
    await waitFor(async () => {
      expect(await roleOfJonas()).toHaveFocus();
    });
    expect(session.changes).toEqual([]);
  },
);

test.each(['unavailable', 'unreachable'] as const)(
  'a role that was not saved is said so, and the choice can be made again (%s)',
  async (answer) => {
    const { user, session } = await openMembers();
    session.changesAnswer = answer;
    await user.selectOptions(await roleOfJonas(), 'Viewer');
    const asked = await question('Make Jonas Weiß a viewer?');
    await user.click(within(asked).getByRole('button', { name: 'Make viewer' }));
    expect(await within(asked).findByRole('alert')).toHaveTextContent(UNAVAILABLE);

    session.changesAnswer = 'served';
    await user.click(within(asked).getByRole('button', { name: 'Make viewer' }));

    await noQuestion();
    expect(await roleOfJonas()).toHaveValue('viewer');
  },
);

test('a role changed without a question and not saved goes back, with the reason', async () => {
  const { user } = await openMembers((session) => {
    session.takeOut('8');
    session.members = [...session.members, memberOf(harborStudio.id, '8', 'Jonas Weiß', 'viewer')];
    session.changesAnswer = 'unavailable';
  });

  await user.selectOptions(await roleOfJonas(), 'Member');

  expect(await screen.findByRole('alert')).toHaveTextContent(UNAVAILABLE);
  expect(await roleOfJonas()).toHaveValue('viewer');
});

test('an owner removes a member after a question, and the list goes on without them', async () => {
  const { user, session } = await openMembers();

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  const asked = await question('Remove Jonas Weiß?');
  expect(asked).toHaveTextContent(
    'They’ll lose access to the workspace at once. Their unfinished tasks will have no assignee.',
  );
  await user.click(within(asked).getByRole('button', { name: 'Remove member' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Jonas Weiß is removed.');
  await noQuestion();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  await waitFor(() => {
    expect(title()).toHaveFocus();
  });
  expect(session.changes).toEqual(['DELETE 8']);
});

test('a member kept after the question is left alone', async () => {
  const { user, session } = await openMembers();
  const remove = screen.getByRole('button', { name: 'Remove Jonas Weiß' });
  await user.click(remove);

  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Keep member' }),
  );

  await noQuestion();
  await waitFor(() => {
    expect(remove).toHaveFocus();
  });
  expect(session.changes).toEqual([]);
});

test('a question is neither answered twice nor closed while the answer is awaited', async () => {
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  const { user, session } = await openMembers((played) => {
    played.changesHeldUntil = until;
  });
  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  const asked = await question('Remove Jonas Weiß?');

  await user.dblClick(within(asked).getByRole('button', { name: 'Remove member' }));
  await user.keyboard('{Escape}');

  expect(within(asked).getByRole('button', { name: 'Keep member' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(asked).toBeVisible();
  release();
  await noQuestion();
  expect(session.changes).toEqual(['DELETE 8']);
});

test('a removal that was not answered can be tried again', async () => {
  const { user, session } = await openMembers();
  session.changesAnswer = 'unavailable';
  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  const asked = await question('Remove Jonas Weiß?');
  await user.click(within(asked).getByRole('button', { name: 'Remove member' }));
  expect(await within(asked).findByRole('alert')).toHaveTextContent(UNAVAILABLE);

  session.changesAnswer = 'served';
  await user.click(within(asked).getByRole('button', { name: 'Remove member' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Jonas Weiß is removed.');
});

test('a member someone else has removed meanwhile counts as removed', async () => {
  const { user, session } = await openMembers();
  session.takeOut('8');

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );

  expect(await screen.findByRole('status')).toHaveTextContent('Jonas Weiß is removed.');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});

test('a role of someone removed meanwhile is refused with the reason', async () => {
  const { user, session } = await openMembers();
  session.takeOut('8');

  await user.selectOptions(await roleOfJonas(), 'Owner');
  await user.click(
    within(await question('Make Jonas Weiß an owner?')).getByRole('button', {
      name: 'Make owner',
    }),
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'They’re no longer in this workspace.',
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  await waitFor(() => {
    expect(title()).toHaveFocus();
  });
});

test.each([
  {
    refusal: 'no longer an owner',
    prepare: (session: Session) => {
      session.makeMember();
    },
    words: 'You can no longer manage the members of this workspace.',
  },
  {
    refusal: 'removed meanwhile',
    prepare: (session: Session) => {
      session.takeOut('8');
    },
    words: 'They’re no longer in this workspace.',
  },
])(
  'the focus is not lost when a role is refused before the page is drawn again ($refusal)',
  async ({ prepare, words }) => {
    const { user, session, queryClient } = await openMembers();
    await user.selectOptions(await roleOfJonas(), 'Owner');
    const yes = within(await question('Make Jonas Weiß an owner?')).getByRole('button', {
      name: 'Make owner',
    });
    prepare(session);

    await pressAndAnswerBeforeDrawn(queryClient, yes);

    expect(await screen.findByRole('alert')).toHaveTextContent(words);
    await noQuestion();
    await waitFor(() => {
      expect(title()).toHaveFocus();
    });
  },
);

test('someone no longer an owner is told so, and the ways to change others go', async () => {
  const { user, session } = await openMembers();
  session.makeMember();

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can no longer manage the members of this workspace.',
  );
  await noQuestion();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  expect(await row('Jonas Weiß')).not.toHaveTextContent('@');
  await waitFor(() => {
    expect(title()).toHaveFocus();
  });
});

test('someone taken out of the workspace meanwhile finds it out of reach', async () => {
  const { user, session } = await openMembers();
  session.takeOutUser(harborStudio.id);

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );

  expect(await screen.findByRole('heading', { name: OUT_OF_REACH })).toBeVisible();
  await noQuestion();
});

test('a member leaves after a question and lands in the workspace that is left', async () => {
  const { user, session, address } = await openMembers((played) => {
    makeMartaMember(played);
  });
  let wasOutOfReach = false;
  const watcher = new MutationObserver(() => {
    wasOutOfReach ||= screen.queryByText(OUT_OF_REACH) !== null;
  });
  watcher.observe(document.body, { childList: true, subtree: true });

  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  const asked = await question('Leave this workspace?');
  expect(asked).toHaveTextContent('you’ll need a new invitation');
  await user.click(within(asked).getByRole('button', { name: 'Leave workspace' }));

  await waitFor(() => {
    expect(address()).toBe(`/workspaces/${personal.id}/tasks`);
  });
  expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Harbor Studio' })).not.toBeInTheDocument();
  watcher.disconnect();
  expect(wasOutOfReach).toBe(false);
  expect(session.changes).toEqual(['POST leave']);
});

test('someone who leaves the only workspace is offered to create one', async () => {
  const { user } = await openMembers((played) => {
    played.workspaces = [harborStudio];
    makeMartaMember(played);
  });

  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  await user.click(
    within(await question('Leave this workspace?')).getByRole('button', {
      name: 'Leave workspace',
    }),
  );

  expect(await homePage()).toBeVisible();
});

test('the only owner is told what to do before leaving', async () => {
  const { user, address } = await openMembers();

  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  const asked = await question('Leave this workspace?');
  await user.click(within(asked).getByRole('button', { name: 'Leave workspace' }));

  expect(await within(asked).findByRole('alert')).toHaveTextContent(
    'You’re the only owner. Make someone else an owner first.',
  );
  await user.click(within(asked).getByRole('button', { name: 'Stay' }));
  await noQuestion();
  expect(address()).toBe(membersAddress);
});

test('leaving that was not answered can be tried again', async () => {
  const { user, session, address } = await openMembers((played) => {
    played.members = [...played.members, memberOf(harborStudio.id, '9', 'Jo', 'owner')];
    played.changesAnswer = 'unavailable';
  });
  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  const asked = await question('Leave this workspace?');
  await user.click(within(asked).getByRole('button', { name: 'Leave workspace' }));
  expect(await within(asked).findByRole('alert')).toHaveTextContent(UNAVAILABLE);

  session.changesAnswer = 'served';
  await user.click(within(asked).getByRole('button', { name: 'Leave workspace' }));

  await waitFor(() => {
    expect(address()).toBe(`/workspaces/${personal.id}/tasks`);
  });
});

test('someone signed out meanwhile is led to sign in and back', async () => {
  const { user, session, address } = await openMembers();
  session.access = 'expired';
  session.refresh = 'expired';

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
  expect(address()).toContain('redirect=');
});

test('a saved role is shown even when the members are not answered after it', async () => {
  const { user, session } = await openMembers();
  session.membersAnswer = 'unavailable';

  await user.selectOptions(await roleOfJonas(), 'Viewer');
  await user.click(
    within(await question('Make Jonas Weiß a viewer?')).getByRole('button', {
      name: 'Make viewer',
    }),
  );

  await noQuestion();
  expect(await roleOfJonas()).toHaveValue('viewer');
  const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(await roleOfJonas()).toHaveValue('viewer');
  session.membersAnswer = 'served';
  await user.click(again);
  await waitFor(() => {
    expect(screen.queryByText('Workspace isn’t answering.')).not.toBeInTheDocument();
  });
});

test('a removed member is gone even when the members are not answered after it', async () => {
  const { user, session } = await openMembers();
  session.membersAnswer = 'unavailable';

  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );

  expect(await screen.findByText('Jonas Weiß is removed.')).toBeVisible();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 })).toBeVisible();
});

test('someone no longer an owner is told so when changing a role', async () => {
  const { user, session } = await openMembers((played) => {
    makeJonasViewer(played);
  });
  session.makeMember();

  await user.selectOptions(await roleOfJonas(), 'Member');

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You can no longer manage the members of this workspace.',
  );
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('someone taken out meanwhile finds the workspace out of reach when changing a role', async () => {
  const { user, session } = await openMembers();
  session.takeOutUser(harborStudio.id);

  await user.selectOptions(await roleOfJonas(), 'Viewer');
  await user.click(
    within(await question('Make Jonas Weiß a viewer?')).getByRole('button', {
      name: 'Make viewer',
    }),
  );

  expect(await screen.findByRole('heading', { name: OUT_OF_REACH })).toBeVisible();
});

test('someone taken out meanwhile leaves all the same', async () => {
  const { user, session, address } = await openMembers(makeMartaMember);
  session.takeOutUser(harborStudio.id);

  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  await user.click(
    within(await question('Leave this workspace?')).getByRole('button', {
      name: 'Leave workspace',
    }),
  );

  await waitFor(() => {
    expect(address()).toBe(`/workspaces/${personal.id}/tasks`);
  });
});

test('a workspace out of reach does not come back while the next page opens', async () => {
  const { user, session, router } = await openMembers();
  session.takeOutUser(harborStudio.id);
  await user.click(screen.getByRole('button', { name: 'Remove Jonas Weiß' }));
  await user.click(
    within(await question('Remove Jonas Weiß?')).getByRole('button', { name: 'Remove member' }),
  );
  await screen.findByRole('heading', { name: OUT_OF_REACH });
  let cameBack = false;
  const watcher = new MutationObserver(() => {
    cameBack ||= screen.queryByRole('heading', { name: 'Members' }) !== null;
  });
  watcher.observe(document.body, { childList: true, subtree: true });

  await user.click(screen.getByRole('link', { name: 'Go to your workspaces' }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe(`/workspaces/${personal.id}/tasks`);
  });
  await screen.findByRole('heading', { name: 'Tasks' });
  watcher.disconnect();
  expect(cameBack).toBe(false);
});

test('an owner is made a member only after a question', async () => {
  const { user, session } = await openMembers((played) => {
    played.takeOut('8');
    played.members = [...played.members, memberOf(harborStudio.id, '8', 'Jonas Weiß', 'owner')];
  });

  await user.selectOptions(await roleOfJonas(), 'Member');
  const asked = await question('Make Jonas Weiß a member?');
  expect(asked).toHaveTextContent('They’ll no longer manage the workspace');
  expect(session.changes).toEqual([]);
  await user.click(within(asked).getByRole('button', { name: 'Make member' }));

  await noQuestion();
  expect(await roleOfJonas()).toHaveValue('member');
});

test('a list of workspaces asked for before leaving does not bring the user back', async () => {
  const { user, session, address, queryClient } = await openMembers((played) => {
    makeMartaMember(played);
    played.workspaces = played.workspaces.slice(0, 1);
  });
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  session.workspacesHeldUntil = until;
  void queryClient.refetchQueries({ queryKey: ['workspaces'], exact: true });
  await waitFor(() => {
    expect(queryClient.isFetching({ queryKey: ['workspaces'], exact: true })).toBe(1);
  });

  await user.click(screen.getByRole('button', { name: 'Leave workspace' }));
  await user.click(
    within(await question('Leave this workspace?')).getByRole('button', {
      name: 'Leave workspace',
    }),
  );
  await waitFor(() => {
    expect(session.workspaces).toEqual([]);
  });
  release();

  expect(await homePage()).toBeVisible();
  expect(address()).toBe('/');
});

test('a refusal leaves the focus where the user has gone on to', async () => {
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  const { user, session, queryClient } = await openMembers((played) => {
    makeJonasViewer(played);
    played.changesHeldUntil = until;
  });
  await user.selectOptions(await roleOfJonas(), 'Member');
  session.takeOut('8');
  await user.click(screen.getByRole('link', { name: 'Tasks' }));
  const search = await screen.findByRole('searchbox');
  await user.type(search, 'log');

  release();
  await waitFor(() => {
    expect(queryClient.isMutating()).toBe(0);
  });
  await user.keyboard('in');

  expect(search).toHaveFocus();
  expect(search).toHaveValue('login');
});

test('the controls and the emails go with the refusal, before anything is asked for again', async () => {
  const { user, session } = await openMembers(makeJonasViewer);
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  session.makeMember();
  session.workspacesHeldUntil = until;

  await user.selectOptions(await roleOfJonas(), 'Member');

  await waitFor(() => {
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
  expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  expect(await row('Jonas Weiß')).not.toHaveTextContent('@');
  expect(await row('Marta Müller')).toHaveTextContent('marta@example.com');
  release();
});

test('someone taken out finds the workspace out of reach when the members are asked for again', async () => {
  const { session, queryClient } = await openMembers();
  session.takeOutUser(harborStudio.id);

  void queryClient.refetchQueries({ queryKey: ['workspaces', harborStudio.id, 'members'] });

  expect(await screen.findByRole('heading', { name: OUT_OF_REACH })).toBeVisible();
});

test.each(['row', 'question'] as const)(
  'a refusal about one member leaves the focus with another (%s)',
  async (place) => {
    const { promise: until, resolve: release } = Promise.withResolvers<void>();
    const { user, session } = await openMembers((played) => {
      makeJonasViewer(played);
      played.members = [...played.members, memberOf(harborStudio.id, '9', 'Jo')];
      played.changesHeldUntil = until;
    });
    await user.selectOptions(await roleOfJonas(), 'Member');
    session.takeOut('8');
    let other = screen.getByRole('button', { name: 'Remove Jo' });
    if (place === 'question') {
      await user.click(other);
      other = within(await question('Remove Jo?')).getByRole('button', { name: 'Keep member' });
      await waitFor(() => {
        expect(other).toHaveFocus();
      });
    } else {
      other.focus();
    }

    release();

    expect(await screen.findByText('They’re no longer in this workspace.')).toBeInTheDocument();
    expect(other).toHaveFocus();
  },
);
