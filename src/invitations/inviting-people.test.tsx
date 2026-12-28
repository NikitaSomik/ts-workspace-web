import { screen, waitFor, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';
import { invitationOf } from '../test/played-invitations';
import { harborStudio, memberOf } from '../test/played-workspaces';

const membersAddress = `/workspaces/${harborStudio.id}/members`;
const formAddress = `${membersAddress}/invite`;

const invite = () => screen.findByRole('link', { name: 'Invite people' });
const form = () => screen.findByRole('region', { name: 'Invite people' });
const emailField = () => screen.findByRole('textbox', { name: 'Email' });
const roleField = () => screen.getByRole('combobox', { name: 'Role' });
const send = () => screen.getByRole('button', { name: 'Send invitation' });
const invitations = () => screen.findByRole('region', { name: 'Invitations' });

/** What the form says over its fields. */
const refusal = async () => within(await form()).findByRole('alert');

test('an owner invites one person after another beside the list', async () => {
  const session = playMonolith('signed-in');
  const { user, address } = open(membersAddress);

  await user.click(await invite());
  expect(await emailField()).toHaveFocus();
  expect(address()).toBe(formAddress);
  expect(document.title).toBe('Invite people · Workspace');
  expect(roleField()).toHaveDisplayValue('Member');
  await user.keyboard('  MÜLLER@example.com ');
  await user.selectOptions(roleField(), 'Viewer');
  await user.click(send());

  expect(await within(await form()).findByRole('status')).toHaveTextContent(
    'Invitation sent to MÜLLER@example.com.',
  );
  expect(await within(await invitations()).findByText('müller@example.com')).toBeVisible();
  expect(await emailField()).toHaveValue('');
  expect(await emailField()).toHaveFocus();
  expect(roleField()).toHaveDisplayValue('Viewer');

  await user.keyboard('anna@example.com{Enter}');

  expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
  expect(session.invitations.map(({ attributes: { email, role } }) => ({ email, role }))).toEqual([
    { email: 'anna@example.com', role: 'viewer' },
    { email: 'müller@example.com', role: 'viewer' },
  ]);
});

test.each([
  ['Member', 'Works on tasks and hosts meetings.'],
  ['Viewer', 'Can look at everything and change nothing.'],
  ['Owner', 'Manages the workspace, its members and its plan, and can remove anyone.'],
])('the form says what a role lets do (%s)', async (role, explanation) => {
  playMonolith('signed-in');
  const { user } = open(formAddress);
  await emailField();

  await user.selectOptions(roleField(), role);

  expect(roleField()).toHaveAccessibleDescription(explanation);
});

test.each(['', 'anna', 'anna@example'])('"%s" is not sent as an email', async (typed) => {
  const session = playMonolith('signed-in');
  const { user } = open(formAddress);
  await user.click(await emailField());
  await user.paste(typed);

  await user.click(send());

  expect(await emailField()).toHaveAccessibleDescription(
    'Enter a full address, like name@company.com.',
  );
  expect(await emailField()).toHaveFocus();
  expect(session.changes).toEqual([]);
});

test.each([
  ['already-member', 'This person is already in the workspace.'],
  ['already-invited', 'This address is already invited. You can send the invitation again.'],
] as const)('an address refused as %s says so, and stays', async (reason, words) => {
  const session = playMonolith('signed-in');
  session.sendingRefusal = reason;
  const { user } = open(formAddress);

  await user.type(await emailField(), 'anna@example.com{Enter}');

  await waitFor(async () => {
    expect(await emailField()).toHaveAccessibleDescription(words);
  });
  expect(await emailField()).toHaveFocus();
  expect(await emailField()).toHaveValue('anna@example.com');
});

test('an address the monolith refuses says why', async () => {
  const session = playMonolith('signed-in');
  session.refusedField = { pointer: '/email', detail: 'This value is not a valid email address.' };
  const { user } = open(formAddress);

  await user.type(await emailField(), 'anna@example.com{Enter}');

  await waitFor(async () => {
    expect(await emailField()).toHaveAccessibleDescription(
      'This value is not a valid email address.',
    );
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
] as const)('an invitation refused as %s explains what to do', async (reason, words) => {
  const session = playMonolith('signed-in');
  session.sendingRefusal = reason;
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}');

  expect(await refusal()).toHaveTextContent(words);
  expect(await emailField()).toHaveValue('anna@example.com');
  session.sendingRefusal = undefined;
  await user.click(send());

  expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
  expect(within(await form()).queryByRole('alert')).not.toBeInTheDocument();
});

test.each(['unavailable', 'unreachable'] as const)(
  'when the monolith is %s, the form stays and is sent again',
  async (answer) => {
    const session = playMonolith('signed-in');
    session.changesAnswer = answer;
    const { user } = open(formAddress);
    await user.type(await emailField(), 'anna@example.com{Enter}');

    expect(await refusal()).toHaveTextContent('Workspace isn’t answering. Try again.');
    expect(await emailField()).toHaveValue('anna@example.com');
    session.changesAnswer = 'served';
    await user.click(send());

    expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
  },
);

test('someone no longer an owner is told so, and what was typed stays', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com');
  session.makeMember();

  await user.click(send());

  expect(await refusal()).toHaveTextContent(
    'You can no longer manage the members of this workspace.',
  );
  await waitFor(() => {
    expect(screen.queryByRole('link', { name: 'Invite people' })).not.toBeInTheDocument();
  });
  expect(screen.queryByRole('region', { name: 'Invitations' })).not.toBeInTheDocument();
  expect(session.memberLists).toBe(2);
  expect(await emailField()).toHaveValue('anna@example.com');
});

test('someone taken out of the workspace meanwhile finds it out of reach', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com');
  session.takeOutUser(harborStudio.id);

  await user.click(send());

  expect(
    await screen.findByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

test('someone who is not an owner is told so at the address of the form', async () => {
  const session = playMonolith('signed-in');
  session.makeMember();
  open(formAddress);

  expect(
    await screen.findByRole('heading', { name: 'You can’t invite people here' }),
  ).toHaveFocus();
  expect(screen.queryByRole('textbox', { name: 'Email' })).not.toBeInTheDocument();
});

test('an invitation is sent once however often the button is pressed', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}{Enter}');

  await user.click(send());
  answer.resolve();

  expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
  expect(session.changes).toEqual(['POST invitations']);
});

test('an empty form closes at once and leads back to what opened it', async () => {
  playMonolith('signed-in');
  const { user, address } = open(membersAddress);
  await user.click(await invite());
  await emailField();

  await user.keyboard('{Escape}');

  await waitFor(() => {
    expect(address()).toBe(membersAddress);
  });
  expect(await invite()).toHaveFocus();
  expect(document.title).toBe('Members · Workspace');
});

test('a form with an email typed asks before it is closed', async () => {
  playMonolith('signed-in');
  const { user, address } = open(membersAddress);
  await user.click(await invite());
  await user.type(await emailField(), 'anna@example.com');

  await user.click(screen.getByRole('link', { name: 'Close the form' }));
  const question = await screen.findByRole('alertdialog', { name: 'Discard what you typed?' });
  await user.click(within(question).getByRole('button', { name: 'Discard' }));

  await waitFor(() => {
    expect(address()).toBe(membersAddress);
  });
});

test('who leaves while the invitation is being sent finds it in the list', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  const { user, address } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}');
  await user.keyboard('{Escape}');
  await screen.findByRole('alertdialog', { name: 'Leave while it’s being saved?' });

  answer.resolve();

  await waitFor(() => {
    expect(address()).toBe(membersAddress);
  });
  expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
});

test('who is in the workspace or invited already shows beside the refused form', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com');
  await within(await invitations()).findByText('Nobody is invited right now.');
  session.sendingRefusal = 'already-member';
  session.members = [...session.members, memberOf(harborStudio.id, '9', 'Anna Lindqvist')];

  await user.click(send());
  expect(await screen.findByText('Anna Lindqvist')).toBeVisible();

  session.sendingRefusal = 'already-invited';
  session.invitations = [invitationOf({ email: 'anna@example.com', workspaceId: harborStudio.id })];
  await user.click(send());
  expect(await within(await invitations()).findByText('anna@example.com')).toBeVisible();
});

test('the email stays as it was sent until the answer, and the focus where the user went', async () => {
  const session = playMonolith('signed-in');
  const answer = Promise.withResolvers<void>();
  session.changesHeldUntil = answer.promise;
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}');

  await user.type(await emailField(), 'jo');
  expect(await emailField()).toHaveValue('anna@example.com');
  await user.click(roleField());
  answer.resolve();

  await waitFor(async () => {
    expect(await emailField()).toHaveValue('');
  });
  expect(roleField()).toHaveFocus();
});

test('an invitation refused while the workspaces are not answered can be sent again', async () => {
  const session = playMonolith('signed-in');
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com');
  session.takeOutUser(harborStudio.id);
  session.answers = 'unavailable';

  await user.click(send());

  expect(await within(await form()).findByRole('alert', {}, { timeout: 5000 })).toHaveTextContent(
    'Workspace isn’t answering. Try again.',
  );
  expect(await emailField()).toHaveValue('anna@example.com');
});

test.each([
  ['already-member', 'This person is already in the workspace.'],
  ['emails-exhausted', 'This address has got as many invitations as it can for now.'],
] as const)('what is said of one address goes with it (%s)', async (reason, words) => {
  const session = playMonolith('signed-in');
  session.sendingRefusal = reason;
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}');
  const said = await within(await form()).findByText(words, { exact: false });

  await user.type(await emailField(), 'x');

  expect(said).not.toBeInTheDocument();
  expect(await emailField()).toBeValid();
});

test('a full plan is still explained while another address is typed', async () => {
  const session = playMonolith('signed-in');
  session.sendingRefusal = 'full';
  const { user } = open(formAddress);
  await user.type(await emailField(), 'anna@example.com{Enter}');
  const said = await refusal();

  await user.type(await emailField(), 'x');

  expect(said).toBeVisible();
});
