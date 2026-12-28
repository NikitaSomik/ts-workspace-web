import { screen, waitFor, within } from '@testing-library/react';
import { expect, onTestFinished, test, vi } from 'vitest';
import { jonas, playMonolith } from '../test/monolith';
import { open, signIn, signInPage } from '../test/open';
import { invitationOf } from '../test/played-invitations';
import { workspaceOf } from '../test/played-workspaces';

const mobileTeam = workspaceOf(3, 'Mobile team');
const SECRET = '3f1d0c5b7a92e846';
const link = `/invitation#${SECRET}`;

const invitation = () => screen.findByRole('heading', { name: 'Join Mobile team' });
const deadLink = () => screen.findByRole('heading', { name: 'This invitation no longer works' });
const accept = () => screen.findByRole('button', { name: 'Accept' });
const decline = () => screen.findByRole('button', { name: 'Decline' });
const question = () =>
  screen.findByRole('alertdialog', { name: 'Decline the invitation to Mobile team?' });

/** Everything this tab keeps under any name. */
const kept = () =>
  Array.from({ length: sessionStorage.length }, (_, index) =>
    sessionStorage.getItem(sessionStorage.key(index) ?? ''),
  );

/** Marta is invited to Mobile team, unless said otherwise. */
function playInvitation(
  state: 'signed-in' | 'signed-out',
  facts: Partial<Parameters<typeof invitationOf>[0]> = {},
) {
  const session = playMonolith(state);
  session.invitationLinks.set(SECRET, {
    workspace: mobileTeam,
    invitation: invitationOf({ email: 'marta@example.com', workspaceId: mobileTeam.id, ...facts }),
  });
  return session;
}

test('the link says who invites, where, as what and until when, and leaves the address', async () => {
  playInvitation('signed-out', { role: 'viewer', inviterName: 'Jonas Weiß' });
  const { address } = open(link);

  expect(await invitation()).toHaveFocus();
  expect(document.title).toBe('Join Mobile team · Workspace');
  expect(
    screen.getByText('Jonas Weiß invites you to join this workspace as a viewer.'),
  ).toBeVisible();
  expect(
    screen.getByText('The invitation is for marta@example.com and works until Jan 4, 2027.'),
  ).toBeVisible();
  expect(address()).toBe('/invitation');
});

test('an invitation by someone whose account is gone names nobody', async () => {
  playInvitation('signed-in', { role: 'owner', inviterName: undefined });
  open(link);

  expect(
    await screen.findByText('You’re invited to join this workspace as an owner.'),
  ).toBeVisible();
});

test('who has an account accepts, and the tasks of the workspace open', async () => {
  playInvitation('signed-in');
  const { user, address } = open(link);

  await user.click(await accept());

  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
  expect(address()).toBe(`/workspaces/${mobileTeam.id}/tasks`);
  expect(screen.getByRole('button', { name: 'Mobile team' })).toBeVisible();
  expect(kept()).toEqual([]);
});

test('who has no account creates one with the invited email and comes back to accept', async () => {
  const session = playInvitation('signed-out');
  const { user, address } = open(link);

  await user.click(await screen.findByRole('link', { name: 'Create account' }));
  expect(await screen.findByLabelText('Email')).toHaveValue('marta@example.com');
  expect(address()).toBe('/register?redirect=%2Finvitation');
  await user.type(screen.getByLabelText('Name'), 'Marta Müller');
  await user.type(screen.getByLabelText('Password'), 'plum-anchor{Enter}');

  expect(await accept()).toBeVisible();
  expect(address()).toBe('/invitation');
  expect(session.workspaces).toHaveLength(2);
});

test('who is signed out signs in with the invited email and comes back to accept', async () => {
  playInvitation('signed-out');
  const { user, address } = open(link);

  await user.click(await screen.findByRole('link', { name: 'Create account' }));
  await user.click(await screen.findByRole('link', { name: 'Sign in' }));
  await signInPage();
  expect(address()).toBe('/sign-in?redirect=%2Finvitation');
  expect(screen.getByLabelText('Email')).toHaveValue('marta@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');

  expect(await accept()).toBeVisible();
});

test('the invitation survives a reload of the page', async () => {
  playInvitation('signed-in');
  open(link);
  await invitation();

  open('/invitation');

  await waitFor(() => {
    expect(screen.getAllByRole('heading', { name: 'Join Mobile team' })).toHaveLength(2);
  });
});

test.each(['signed-in', 'signed-out'] as const)(
  'an invitation is declined after a question (%s)',
  async (state) => {
    const session = playInvitation(state);
    const { user } = open(link);

    await user.click(await decline());
    const asked = await question();
    expect(asked).toHaveAccessibleDescription(
      'The link will stop working for good. To join later, you’ll need a new invitation.',
    );
    await user.click(within(asked).getByRole('button', { name: 'Decline' }));

    expect(await screen.findByRole('heading', { name: 'Invitation declined' })).toHaveFocus();
    expect(session.invitationLinks.size).toBe(0);
    expect(kept()).toEqual([]);
  },
);

test('an invitation kept after the question is left alone', async () => {
  const session = playInvitation('signed-in');
  const { user } = open(link);
  await user.click(await decline());

  await user.click(within(await question()).getByRole('button', { name: 'Keep invitation' }));

  await waitFor(() => {
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
  expect(await accept()).toBeVisible();
  expect(session.invitationLinks.size).toBe(1);
});

test('someone with another email signs out to use the invited one', async () => {
  const session = playInvitation('signed-in');
  session.user = jonas;
  const { user, address, queryClient } = open(link);

  expect(
    await screen.findByRole('heading', { name: 'This invitation is for another email' }),
  ).toHaveFocus();
  expect(
    screen.getByText('It’s for marta@example.com, and you’re signed in as jonas@example.com.'),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Sign out and use another account' }));

  expect(await screen.findByRole('link', { name: 'Create account' })).toBeVisible();
  expect(await invitation()).toHaveFocus();
  expect(session.received).toContain('logout');
  expect(queryClient.getQueryCache().getAll()).toHaveLength(1);
  expect(queryClient.getQueryData(['profile'])).toBeUndefined();
  expect(address()).toBe('/invitation');
});

test('a sign-out that was not answered can be tried again', async () => {
  const session = playInvitation('signed-in');
  session.user = jonas;
  session.signOut = 'unavailable';
  const { user } = open(link);
  const signOut = await screen.findByRole('button', { name: 'Sign out and use another account' });
  await user.click(signOut);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You’re still signed in: Workspace isn’t answering. Try again.',
  );

  session.signOut = 'accepted';
  await user.click(signOut);

  expect(await screen.findByRole('link', { name: 'Create account' })).toBeVisible();
});

test('someone who has signed in as another meanwhile sees whose invitation it is', async () => {
  const session = playInvitation('signed-in');
  const { user } = open(link);
  const button = await accept();
  session.user = jonas;

  await user.click(button);

  expect(
    await screen.findByRole('heading', { name: 'This invitation is for another email' }),
  ).toBeVisible();
});

test('someone whose session has ended meanwhile is asked to sign in, not taken away', async () => {
  const session = playInvitation('signed-in');
  const { user, address } = open(link);
  const button = await accept();
  session.access = 'expired';
  session.refresh = 'expired';

  await user.click(button);

  expect(await screen.findByRole('link', { name: 'Sign in' })).toBeVisible();
  await waitFor(() => {
    expect(screen.getByRole('heading', { name: 'Join Mobile team' })).toHaveFocus();
  });
  expect(address()).toBe('/invitation');
});

test.each([
  ['Jonas Weiß', 'Ask Jonas Weiß to free a place'],
  [undefined, 'Ask an owner to free a place'],
])('a full workspace says whom to ask (%s), and is tried again', async (inviterName, words) => {
  const session = playInvitation('signed-in', { inviterName });
  session.places = 'taken';
  const { user } = open(link);
  await user.click(await accept());
  expect(await screen.findByRole('alert')).toHaveTextContent(
    `This workspace has no free places. ${words}, then accept by Jan 4, 2027.`,
  );

  session.places = 'free';
  await user.click(await accept());

  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
});

test.each(['Accept', 'Decline'])(
  'when the monolith is not answering, %s is tried again',
  async (name) => {
    const session = playInvitation('signed-in');
    const { user } = open(link);
    await invitation();
    session.invitationLinksAnswer = 'unavailable';
    await user.click(screen.getByRole('button', { name }));
    if (name === 'Decline') {
      await user.click(within(await question()).getByRole('button', { name }));
    }
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Workspace isn’t answering. Try again.',
    );
    expect(kept()).toEqual([SECRET]);

    session.invitationLinksAnswer = 'served';
    await user.click(screen.getByRole('button', { name }));

    await waitFor(() => {
      expect(session.invitationLinks.size).toBe(0);
    });
  },
);

test('an invitation that did not load is asked for again', async () => {
  const session = playInvitation('signed-in');
  session.invitationLinksAnswer = 'unavailable';
  const { user } = open(link);
  const retry = await screen.findByRole('button', { name: 'Try again' });

  session.invitationLinksAnswer = 'served';
  await user.click(retry);

  expect(await invitation()).toBeVisible();
});

test.each([
  ['used, cancelled or cut short', '/invitation#3f1d'],
  ['without a secret', '/invitation'],
])('a link %s no longer works', async (_, address) => {
  playMonolith('signed-out');
  open(address);

  expect(await deadLink()).toHaveFocus();
  expect(screen.getByRole('link', { name: 'Go to your workspaces' })).toBeVisible();
  expect(kept()).toEqual([]);
});

test.each(['Accept', 'Decline'])('an invitation gone meanwhile is said so (%s)', async (name) => {
  const session = playInvitation('signed-in');
  const { user } = open(link);
  await invitation();
  session.invitationLinks.clear();

  await user.click(screen.getByRole('button', { name }));
  if (name === 'Decline') {
    await user.click(within(await question()).getByRole('button', { name }));
  }

  expect(await deadLink()).toBeVisible();
  expect(kept()).toEqual([]);
});

test('a link that no longer works says so even when who is signed in is not answered', async () => {
  const session = playMonolith('signed-in');
  session.profile = 'unavailable';
  open(link);

  expect(await deadLink()).toBeVisible();
  expect(kept()).toEqual([]);
});

test('an invitation is not shown until it is known who is signed in', async () => {
  const session = playInvitation('signed-in');
  session.profile = 'unavailable';
  const { user } = open(link);
  const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 5000 });
  expect(kept()).toEqual([SECRET]);

  session.profile = 'served';
  await user.click(retry);

  expect(await accept()).toBeVisible();
}, 10_000);

test('a newer link opened in the same tab starts the page anew', async () => {
  const session = playInvitation('signed-in');
  const { user, router } = open(link);
  await user.click(await decline());
  await user.click(within(await question()).getByRole('button', { name: 'Decline' }));
  await screen.findByRole('heading', { name: 'Invitation declined' });
  session.invitationLinks.set('newer', {
    workspace: workspaceOf(4, 'Design team'),
    invitation: invitationOf({ email: 'marta@example.com', workspaceId: mobileTeam.id }),
  });

  router.history.push('/invitation#newer');

  expect(await screen.findByRole('heading', { name: 'Join Design team' })).toBeVisible();
  expect(router.history.location.href).toBe('/invitation');
});

test('an invitation is accepted once however often the button is pressed', async () => {
  const session = playInvitation('signed-in');
  const answer = Promise.withResolvers<void>();
  session.invitationAnswersHeldUntil = answer.promise;
  const { user } = open(link);
  const button = await accept();

  await user.click(button);
  await user.click(button);

  expect(button).toHaveAttribute('aria-disabled', 'true');
  expect(await decline()).toHaveAttribute('aria-disabled', 'true');
  answer.resolve();
  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
  expect(session.acceptances).toBe(1);
});

test('the page says that the invitation is loading, with the secret out of the address', async () => {
  const session = playInvitation('signed-in');
  const answer = Promise.withResolvers<void>();
  session.invitationLinksHeldUntil = answer.promise;
  const { address } = open(link);

  expect(await screen.findByText('Loading…', {}, { timeout: 3000 })).toBeVisible();
  expect(address()).toBe('/invitation');
  answer.resolve();

  expect(await invitation()).toBeVisible();
});

test('who comes back signed in is not shown the page of before', async () => {
  const session = playInvitation('signed-out');
  const { user, address } = open(link);
  await user.click(await screen.findByRole('link', { name: 'Sign in' }));
  await signInPage();
  const answer = Promise.withResolvers<void>();
  session.profileHeldUntil = answer.promise;

  await user.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');
  await waitFor(() => {
    expect(address()).toBe('/invitation');
  });
  expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument();
  answer.resolve();

  expect(await accept()).toBeVisible();
});

test.each([
  ['the email is taken', 'email-taken', 'Sign in with it'],
  ['only the sign-in after it failed', 'accepted', undefined],
] as const)('the email goes along to sign-in when %s', async (_, registration, follow) => {
  const session = playInvitation('signed-out');
  session.registration = registration;
  session.signIn = 'unavailable';
  const { user } = open(link);
  await user.click(await screen.findByRole('link', { name: 'Create account' }));
  await user.type(await screen.findByLabelText('Name'), 'Marta Müller');
  await user.type(screen.getByLabelText('Password'), 'plum-anchor{Enter}');
  if (follow !== undefined) {
    await user.click(await screen.findByRole('link', { name: follow }));
  }

  await signInPage();
  expect(screen.getByLabelText('Email')).toHaveValue('marta@example.com');
});

test('a browser that blocks storage still opens the invitation', async () => {
  for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
    const blocked = vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    onTestFinished(() => {
      blocked.mockRestore();
    });
  }
  playInvitation('signed-in');
  const { user, address } = open(link);

  await user.click(await accept());

  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
  expect(address()).toBe(`/workspaces/${mobileTeam.id}/tasks`);
});

test('a link opened when the storage is full wins over the one kept before', async () => {
  const session = playInvitation('signed-in');
  session.invitationLinks.set('older', {
    workspace: workspaceOf(4, 'Design team'),
    invitation: invitationOf({ email: 'marta@example.com', workspaceId: mobileTeam.id }),
  });
  const { user, router } = open('/invitation#older');
  await screen.findByRole('heading', { name: 'Join Design team' });
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError');
  });
  onTestFinished(() => {
    full.mockRestore();
  });

  router.history.push(link);

  expect(await invitation()).toBeVisible();
  await user.click(await accept());
  expect(await screen.findByRole('heading', { name: 'Tasks', level: 1 })).toBeVisible();
  expect(kept()).toEqual([]);
});

test('a late answer about an old link leaves the newer one kept', async () => {
  const session = playInvitation('signed-in');
  const answer = Promise.withResolvers<void>();
  session.invitationLinksHeldUntil = answer.promise;
  const { router } = open('/invitation#replaced');
  await waitFor(() => {
    expect(kept()).toEqual(['replaced']);
  });
  session.invitationLinksHeldUntil = Promise.resolve();

  router.history.push(link);
  await invitation();
  answer.resolve();
  await answer.promise;
  await new Promise((resolve) => {
    setTimeout(resolve, 50);
  });

  expect(kept()).toEqual([SECRET]);
});

test('the page follows who signs in and out in another tab', async () => {
  const session = playInvitation('signed-out');
  open(link);
  await screen.findByRole('link', { name: 'Create account' });

  const other = open('/sign-in');
  await signIn(other.user);
  expect(await accept()).toBeVisible();

  session.access = 'expired';
  session.refresh = 'expired';
  const channel = new BroadcastChannel('session');
  channel.postMessage('signed-out');
  onTestFinished(() => {
    channel.close();
  });
  expect(await screen.findByRole('link', { name: 'Create account' })).toBeVisible();
});
