import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { pressAndAnswerBeforeDrawn } from '../test/answer-before-drawn';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { invitationOf } from '../test/played-invitations';
import { harborStudio, memberOf } from '../test/played-workspaces';

const membersAddress = `/workspaces/${harborStudio.id}/members`;
const UNAVAILABLE = 'Workspace isn’t answering. Try again.';

type Session = ReturnType<typeof playMonolith>;

const toHarbor = (facts: Omit<Parameters<typeof invitationOf>[0], 'workspaceId'>) =>
  invitationOf({ ...facts, workspaceId: harborStudio.id });
const section = () => screen.findByRole('region', { name: 'Invitations' });
const heading = () => screen.getByRole('heading', { name: 'Invitations' });
const question = () =>
  screen.findByRole('alertdialog', { name: 'Cancel the invitation to anna@example.com?' });
const noQuestion = () =>
  waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
const row = async (email: string) => {
  const items = await within(await section()).findAllByRole('listitem');
  const found = items.find((item) => item.textContent.includes(email));
  if (found === undefined) {
    throw new Error(`No row of ${email}`);
  }
  return found;
};

/** Opens the members of Harbor Studio, which Marta owns and has invited Anna to. */
async function openInvitations(prepare?: (session: Session) => void) {
  const session = playMonolith('signed-in');
  session.invitations = [toHarbor({ email: 'anna@example.com' })];
  prepare?.(session);
  const app = open(membersAddress);
  await section();
  return { ...app, session };
}

const press = async (email: string, name: string) =>
  within(await row(email)).findByRole('button', { name });

test('an owner sees who is invited, as what, by whom and what became of it', async () => {
  await openInvitations((session) => {
    session.invitations = [
      toHarbor({ email: 'anna@example.com', role: 'viewer' }),
      toHarbor({ email: 'jo@example.com', status: 'declined' }),
      toHarbor({ email: 'MÜLLER@example.com', status: 'expired', inviterName: undefined }),
    ];
  });

  const anna = await row('anna@example.com');
  expect(anna).toHaveTextContent('Viewer');
  expect(anna).toHaveTextContent('Invited by Marta Müller');
  expect(anna).toHaveTextContent('Waiting until Jan 4, 2027');
  expect(
    within(anna).getByRole('button', { name: 'Send again to anna@example.com' }),
  ).toBeVisible();
  expect(
    within(anna).getByRole('button', { name: 'Cancel the invitation to anna@example.com' }),
  ).toBeVisible();
  const jo = await row('jo@example.com');
  expect(jo).toHaveTextContent('Declined');
  expect(within(jo).queryByRole('button')).not.toBeInTheDocument();
  const mueller = await row('müller@example.com');
  expect(mueller).toHaveTextContent('Invited by Someone who left');
  expect(mueller).toHaveTextContent('Expired Jan 4, 2027');
  expect(within(mueller).getAllByRole('button')).toHaveLength(1);
});

test('an owner who has invited nobody is told so', async () => {
  await openInvitations((session) => {
    session.invitations = [];
  });

  expect(await within(await section()).findByText('Nobody is invited right now.')).toBeVisible();
});

test.each([
  ['a member', 'makeMember'],
  ['a viewer', 'makeViewer'],
] as const)('%s sees no invitations and no way to invite', async (_, demote) => {
  const session = playMonolith('signed-in');
  session[demote]();
  open(membersAddress);

  await screen.findByRole('button', { name: 'Leave workspace' });

  expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Invite people' })).not.toBeInTheDocument();
});

test('the section says that the invitations are loading', async () => {
  const { promise: until, resolve: release } = Promise.withResolvers<void>();
  await openInvitations((session) => {
    session.invitationsHeldUntil = until;
  });

  expect(await within(await section()).findByText('Loading…')).toBeVisible();
  release();

  expect(await row('anna@example.com')).toBeVisible();
  expect(within(await section()).queryByText('Loading…')).not.toBeInTheDocument();
});

test('invitations that were not answered are asked for again', async () => {
  const { user, session } = await openInvitations((played) => {
    played.invitationsAnswer = 'unavailable';
  });
  const again = await within(await section()).findByRole(
    'button',
    { name: 'Try again' },
    { timeout: 5000 },
  );

  session.invitationsAnswer = 'served';
  await user.click(again);

  expect(await row('anna@example.com')).toBeVisible();
  await waitFor(() => {
    expect(heading()).toHaveFocus();
  });
});

test('twenty invitations are shown at first, and the rest on demand', async () => {
  const { user } = await openInvitations((session) => {
    session.invitations = Array.from({ length: 21 }, (_, index) =>
      toHarbor({ email: `person-${index}@example.com`, status: 'declined' }),
    );
  });
  expect(await within(await section()).findAllByRole('listitem')).toHaveLength(20);
  expect(await section()).toHaveTextContent('21');

  await user.click(within(await section()).getByRole('button', { name: 'Show more' }));

  await waitFor(async () => {
    expect(await row('person-20@example.com')).toHaveFocus();
  });
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
});

test('an invitation is sent again and waits longer', async () => {
  const { user, session } = await openInvitations();

  await user.click(await press('anna@example.com', 'Send again to anna@example.com'));

  expect(await within(await row('anna@example.com')).findByRole('status')).toHaveTextContent(
    'Sent again.',
  );
  await waitFor(async () => {
    expect(await row('anna@example.com')).toHaveTextContent('Waiting until Jan 6, 2027');
  });
  expect(session.changes).toEqual(['POST send-again']);
});

test('an expired invitation sent again waits once more', async () => {
  const { user } = await openInvitations((session) => {
    session.invitations = [toHarbor({ email: 'anna@example.com', status: 'expired' })];
  });

  await user.click(await press('anna@example.com', 'Send again to anna@example.com'));

  await waitFor(async () => {
    expect(await row('anna@example.com')).toHaveTextContent('Waiting until Jan 6, 2027');
  });
});

test.each([
  [
    'full',
    'All 3 places of your plan are taken: 2 members and 1 waiting invitation. Cancel an invitation or remove a member to free a place.',
  ],
  [
    'emails-exhausted',
    'This address has got as many invitations as it can for now. Try again in 7 days.',
  ],
  ['unanswered', 'Too many of your invitations are still unanswered. Try again in about 2 hours.'],
] as const)('an invitation not sent again says why (%s)', async (refusal, words) => {
  const { user } = await openInvitations((session) => {
    session.sendingRefusal = refusal;
  });

  await user.click(await press('anna@example.com', 'Send again to anna@example.com'));

  expect(await within(await row('anna@example.com')).findByRole('alert')).toHaveTextContent(words);
});

test('sending again that was not answered can be tried again', async () => {
  const { user, session } = await openInvitations((played) => {
    played.changesAnswer = 'unavailable';
  });
  const again = await press('anna@example.com', 'Send again to anna@example.com');
  await user.click(again);
  expect(await within(await row('anna@example.com')).findByRole('alert')).toHaveTextContent(
    UNAVAILABLE,
  );

  session.changesAnswer = 'served';
  await user.click(again);

  expect(await within(await row('anna@example.com')).findByRole('status')).toHaveTextContent(
    'Sent again.',
  );
  expect(screen.queryByText(UNAVAILABLE)).not.toBeInTheDocument();
});

test('an owner cancels an invitation after a question', async () => {
  const { user, session } = await openInvitations();
  const [anna] = session.invitations;

  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  const asked = await question();
  expect(asked).toHaveTextContent('The link in the email will stop working for good.');
  await user.click(within(asked).getByRole('button', { name: 'Cancel invitation' }));

  await noQuestion();
  expect(await within(await section()).findByRole('status')).toHaveTextContent(
    'The invitation to anna@example.com is cancelled.',
  );
  expect(await within(await section()).findByText('Nobody is invited right now.')).toBeVisible();
  await waitFor(() => {
    expect(heading()).toHaveFocus();
  });
  expect(session.changes).toEqual([`DELETE ${anna?.id}`]);
});

test('an invitation kept after the question is left alone', async () => {
  const { user, session } = await openInvitations();
  const cancel = await press('anna@example.com', 'Cancel the invitation to anna@example.com');
  await user.click(cancel);

  await user.click(within(await question()).getByRole('button', { name: 'Keep invitation' }));

  await noQuestion();
  await waitFor(() => {
    expect(cancel).toHaveFocus();
  });
  expect(session.changes).toEqual([]);
});

test('a cancellation that was not answered can be tried again', async () => {
  const { user, session } = await openInvitations((played) => {
    played.changesAnswer = 'unavailable';
  });
  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  const asked = await question();
  await user.click(within(asked).getByRole('button', { name: 'Cancel invitation' }));
  expect(await within(asked).findByRole('alert')).toHaveTextContent(UNAVAILABLE);

  session.changesAnswer = 'served';
  await user.click(within(asked).getByRole('button', { name: 'Cancel invitation' }));

  await noQuestion();
  expect(await within(await section()).findByRole('status')).toHaveTextContent('is cancelled');
});

test.each([
  [
    'Send again to anna@example.com',
    'The invitation to anna@example.com can’t be sent again: it was answered, cancelled or replaced by a newer one.',
  ],
  [
    'Cancel the invitation to anna@example.com',
    'The invitation to anna@example.com isn’t waiting any more.',
  ],
])('an invitation answered meanwhile is said so and goes (%s)', async (button, words) => {
  const { user, session } = await openInvitations();
  const pressed = await press('anna@example.com', button);
  session.invitations = [toHarbor({ email: 'anna@example.com', status: 'accepted' })];

  await user.click(pressed);
  if (button.startsWith('Cancel')) {
    await user.click(within(await question()).getByRole('button', { name: 'Cancel invitation' }));
  }

  await noQuestion();
  expect(await within(await section()).findByRole('alert')).toHaveTextContent(words);
  expect(await within(await section()).findByText('Nobody is invited right now.')).toBeVisible();
  await waitFor(() => {
    expect(heading()).toHaveFocus();
  });
});

test.each(['Send again to anna@example.com', 'Cancel the invitation to anna@example.com'])(
  'someone no longer an owner is told so, and the invitations go (%s)',
  async (button) => {
    const { user, session } = await openInvitations();
    const pressed = await press('anna@example.com', button);
    session.makeMember();

    await user.click(pressed);
    if (button.startsWith('Cancel')) {
      await user.click(within(await question()).getByRole('button', { name: 'Cancel invitation' }));
    }

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can no longer manage the members of this workspace.',
    );
    expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument();
    expect(session.memberLists).toBe(2);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Members' })).toHaveFocus();
    });
  },
);

test('the focus is not lost when an invitation is gone before the page is drawn again', async () => {
  const { user, session, queryClient } = await openInvitations();
  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  const yes = within(await question()).getByRole('button', { name: 'Cancel invitation' });
  session.invitations = [toHarbor({ email: 'anna@example.com', status: 'accepted' })];

  await pressAndAnswerBeforeDrawn(queryClient, yes);

  expect(await screen.findByText('Nobody is invited right now.')).toBeVisible();
  await noQuestion();
  await waitFor(() => {
    expect(heading()).toHaveFocus();
  });
});

test('someone taken out of the workspace meanwhile finds it out of reach', async () => {
  const { user, session } = await openInvitations();
  const pressed = await press('anna@example.com', 'Send again to anna@example.com');
  session.takeOutUser(harborStudio.id);

  await user.click(pressed);

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('an invitation accepted meanwhile is among the members when it is sent again', async () => {
  const { user, session } = await openInvitations();
  const pressed = await press('anna@example.com', 'Send again to anna@example.com');
  session.invitations = [];
  session.members = [...session.members, memberOf(harborStudio.id, '9', 'Anna Lindqvist')];

  await user.click(pressed);

  expect(await screen.findByText('Anna Lindqvist')).toBeVisible();
});

test('the invitations go when their list is refused to someone no longer an owner', async () => {
  const { session, queryClient } = await openInvitations();
  await row('anna@example.com');
  session.makeMember();

  await queryClient.invalidateQueries({
    queryKey: ['workspaces', harborStudio.id, 'invitations'],
  });

  await waitFor(() => {
    expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument();
  });
});

test('what is said of one invitation goes when another is sent again', async () => {
  const { user } = await openInvitations((session) => {
    session.invitations = [
      toHarbor({ email: 'anna@example.com' }),
      toHarbor({ email: 'jo@example.com' }),
    ];
  });
  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  await user.click(within(await question()).getByRole('button', { name: 'Cancel invitation' }));
  const news = await screen.findByText('The invitation to anna@example.com is cancelled.');

  await user.click(await press('jo@example.com', 'Send again to jo@example.com'));

  expect(news).not.toBeInTheDocument();
});

test('a cancellation that failed and was given up is asked about anew', async () => {
  const { user, session } = await openInvitations();
  session.changesAnswer = 'unavailable';
  const cancel = await press('anna@example.com', 'Cancel the invitation to anna@example.com');
  await user.click(cancel);
  await user.click(within(await question()).getByRole('button', { name: 'Cancel invitation' }));
  await within(await question()).findByRole('alert');
  await user.click(within(await question()).getByRole('button', { name: 'Keep invitation' }));
  await noQuestion();

  await user.click(cancel);

  expect(within(await question()).queryByRole('alert')).not.toBeInTheDocument();
});

test('an expired invitation to an address invited again says why it can’t be sent', async () => {
  const { user, session } = await openInvitations((played) => {
    played.invitations = [toHarbor({ email: 'anna@example.com', status: 'expired' })];
  });
  await user.click(await screen.findByRole('link', { name: 'Invite people' }));
  await user.type(await screen.findByRole('textbox', { name: 'Email' }), 'anna@example.com{Enter}');
  await waitFor(async () => {
    expect(await within(await section()).findAllByRole('listitem')).toHaveLength(2);
  });
  const [, expired] = await within(await section()).findAllByRole('button', {
    name: 'Send again to anna@example.com',
  });
  if (expired === undefined) {
    throw new Error('The expired invitation has no button');
  }

  await user.click(expired);

  expect(await within(await section()).findByRole('alert')).toHaveTextContent(
    'can’t be sent again: it was answered, cancelled or replaced by a newer one.',
  );
  expect(session.invitations).toHaveLength(2);
});

test('a cancelled invitation goes before the list is answered again', async () => {
  const { user, session } = await openInvitations();
  await row('anna@example.com');
  session.invitationsAnswer = 'unavailable';

  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  await user.click(within(await question()).getByRole('button', { name: 'Cancel invitation' }));

  expect(await screen.findByText('The invitation to anna@example.com is cancelled.')).toBeVisible();
  expect(within(await section()).queryByRole('listitem')).not.toBeInTheDocument();
});

test('a cancellation refused while the workspaces are not answered can be tried again', async () => {
  const { user, session } = await openInvitations();
  await row('anna@example.com');
  session.invitations = [];
  session.answers = 'unavailable';

  await user.click(await press('anna@example.com', 'Cancel the invitation to anna@example.com'));
  const asked = await question();
  await user.click(within(asked).getByRole('button', { name: 'Cancel invitation' }));

  expect(await within(asked).findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
    UNAVAILABLE,
  );
});

test('someone no longer an owner is told so while the members are not answered', async () => {
  const { user, session } = await openInvitations((played) => {
    played.membersAnswer = 'unavailable';
  });
  const pressed = await press('anna@example.com', 'Send again to anna@example.com');
  session.makeMember();

  await user.click(pressed);

  expect(await screen.findByText(/^You can no longer manage/)).toBeVisible();
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Members' })).toHaveFocus();
  });
}, 15_000);

test('the invitations go with their refusal while the workspaces are not answered', async () => {
  const { session, queryClient } = await openInvitations();
  await row('anna@example.com');
  session.makeMember();
  session.answers = 'unavailable';

  void queryClient.invalidateQueries({
    queryKey: ['workspaces', harborStudio.id, 'invitations'],
  });

  await waitFor(() => {
    expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument();
  });
});
