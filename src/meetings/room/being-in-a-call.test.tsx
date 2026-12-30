import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { playMonolith } from '../../test/monolith';
import { open } from '../../test/open';
import { deviceOf, playDevices } from '../../test/played-devices';
import { participantOf, PlayedLine } from '../../test/played-line';
import { meetingOf } from '../../test/played-meetings';
import { harborStudio, memberOf } from '../../test/played-workspaces';
import type { LineProps } from './line';
import { LineContext } from './line-context';
import { LoadedLine } from './loaded-line';

const workspaceId = harborStudio.id;
const limits = { participants: 10, minutes: 40 };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-28T12:00:00') });
});
afterEach(() => {
  vi.useRealTimers();
});

const joinButton = () => screen.findByRole('button', { name: 'Join meeting' });
const people = async () =>
  within(await screen.findByRole('list', { name: 'In the call' }))
    .getAllByRole('listitem')
    .map((tile) => tile.textContent);

function openMeeting(facts: Partial<Parameters<typeof meetingOf>[0]> = {}) {
  const session = playMonolith('signed-in');
  const devices = playDevices();
  const meeting = meetingOf({ workspaceId, name: 'Design review', ...facts });
  session.meet.meetings = [meeting];
  const line = new PlayedLine([participantOf('7')]);
  const app = open(`/workspaces/${workspaceId}/meetings/${meeting.id}`, line.around);
  return { ...app, session, devices, meeting, line };
}

async function joinMeeting(facts?: Parameters<typeof openMeeting>[0]) {
  const opened = openMeeting(facts);
  await opened.user.click(await joinButton());
  await screen.findByRole('button', { name: 'Leave' });
  return opened;
}

test('a user looks at themselves, chooses a microphone and joins with both', async () => {
  const { user, devices, line } = openMeeting({ recording: { state: 'recording' } });
  await joinButton();
  expect(screen.getByText('Sound is recorded')).toBeVisible();
  expect(screen.getByText('Your camera is off')).toBeVisible();
  expect(screen.queryByLabelText('Your camera')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Turn camera on' }));
  expect(await screen.findByLabelText('Your camera')).toBeVisible();
  expect(devices.running).toBe(1);
  await user.selectOptions(await screen.findByLabelText('Microphone'), 'Headset');
  await user.click(await joinButton());

  expect(await screen.findByRole('heading', { name: 'Design review' })).toHaveFocus();
  expect(line.entries).toEqual([
    {
      url: 'wss://livekit.example.com',
      token: 'let-me-in',
      devices: {
        microphone: { isOn: true, deviceId: 'headset' },
        camera: { isOn: true, deviceId: undefined },
      },
    },
  ]);
  expect(devices.running).toBe(0);
});

test('a microphone is on and a camera is off until the user says otherwise', async () => {
  const { user, devices, line } = openMeeting();
  await screen.findByLabelText('Microphone');
  expect(devices.asked).toEqual([{ audio: true }]);
  expect(devices.running).toBe(0);

  await user.click(screen.getByRole('button', { name: 'Mute' }));
  expect(screen.getByRole('button', { name: 'Unmute' })).toBeVisible();
  await user.click(await joinButton());

  await screen.findByRole('button', { name: 'Leave' });
  expect(line.entries[0]?.devices).toEqual({
    microphone: { isOn: false, deviceId: undefined },
    camera: { isOn: false, deviceId: undefined },
  });
});

test.each([
  { error: 'NotAllowedError', words: /Your browser blocks the microphone\. Allow it/ },
  { error: 'NotFoundError', words: /No microphone was found\. Connect one/ },
  { error: 'NotReadableError', words: /The microphone didn’t start\. Another app/ },
])('without a microphone ($error) there is advice, and the way in', async ({ error, words }) => {
  const session = playMonolith('signed-in');
  const devices = playDevices();
  devices.refusals.audio = error;
  const meeting = meetingOf({ workspaceId, name: 'Design review' });
  session.meet.meetings = [meeting];
  const line = new PlayedLine([participantOf('7')]);
  const { user } = open(`/workspaces/${workspaceId}/meetings/${meeting.id}`, line.around);

  expect(await screen.findByText(words)).toHaveTextContent('You can join without it.');
  expect(screen.getByRole('button', { name: 'Unmute' })).toBeVisible();
  await user.click(await joinButton());

  expect(await screen.findByRole('button', { name: 'Leave' })).toBeVisible();
  expect(line.entries[0]?.devices.microphone.isOn).toBe(false);
});

test('a refused camera leaves the user without a picture, and says why', async () => {
  const { user, devices } = openMeeting();
  await joinButton();
  devices.refusals.video = 'NotAllowedError';

  await user.click(screen.getByRole('button', { name: 'Turn camera on' }));

  expect(await screen.findByText(/Your browser blocks the camera/)).toBeVisible();
  expect(screen.getByText('Your camera is off')).toBeVisible();

  delete devices.refusals.video;
  await user.click(screen.getByRole('button', { name: 'Turn camera on' }));
  expect(await screen.findByLabelText('Your camera')).toBeVisible();
  expect(screen.queryByText(/Your browser blocks/)).not.toBeInTheDocument();
});

test('the call shows who is there, who speaks and who is muted', async () => {
  const { line } = await joinMeeting();
  expect(await screen.findByText(/Only you are here\./)).toBeVisible();

  line.show({
    participants: [
      participantOf('7', { isMuted: true }),
      participantOf('8', { isSpeaking: true, picture: <i>A picture</i> }),
      participantOf('99'),
    ],
  });

  await waitFor(async () => {
    expect(await people()).toEqual([
      'MMYouMuted',
      'A pictureJonas WeißSpeaking',
      'Someone who left',
    ]);
  });
  expect(screen.queryByText(/Only you are here/)).not.toBeInTheDocument();
  expect(screen.queryByText('Sound is recorded')).not.toBeInTheDocument();
});

test('a recorded call says so all the time', async () => {
  const { user, line } = await joinMeeting({ recording: { state: 'recording' } });
  expect(screen.getByText('Sound is recorded')).toBeVisible();

  line.show({ connection: 'reconnecting' });
  expect(screen.getByText('Sound is recorded')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('The connection is lost. Reconnecting…');
  await user.click(screen.getByRole('button', { name: 'Mute' }));
  expect(line.turns).toEqual([['microphone', 'off']]);
  expect(screen.getByRole('button', { name: 'Turn camera on' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );

  line.show({ connection: 'connected' });
  expect(screen.queryByText(/Reconnecting/)).not.toBeInTheDocument();
});

test('a user turns their own microphone and camera on and off', async () => {
  const { user, line } = await joinMeeting();
  await user.click(screen.getByRole('button', { name: 'Mute' }));
  await user.click(screen.getByRole('button', { name: 'Turn camera on' }));
  expect(line.turns).toEqual([
    ['microphone', 'off'],
    ['camera', 'on'],
  ]);

  line.show({
    devices: {
      microphone: { isOn: false, isChanging: false, problem: undefined },
      camera: { isOn: false, isChanging: false, problem: 'blocked' },
    },
  });

  expect(screen.getByRole('button', { name: 'Unmute' })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent('Your browser blocks the camera.');
});

const ownScreen = { isOn: false, isChanging: false, problem: undefined };
const showButton = () => screen.getByRole('button', { name: 'Show screen' });

test('a user shows their screen and stops', async () => {
  const { user, line } = await joinMeeting();
  await user.click(showButton());
  expect(line.screenTurns).toEqual(['on']);

  line.show({ ownScreen: { ...ownScreen, isChanging: true } });
  expect(showButton()).toHaveAttribute('aria-disabled', 'true');
  expect(screen.queryByText('You are showing your screen')).not.toBeInTheDocument();

  line.show({ ownScreen: { ...ownScreen, isOn: true } });
  expect(screen.getByText('You are showing your screen')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('You are showing your screen.');
  expect(await people()).toEqual(['MMYou']);

  await user.click(screen.getByRole('button', { name: 'Stop showing' }));
  expect(line.screenTurns).toEqual(['on', 'off']);
  line.show({ ownScreen });
  expect(screen.queryByText('You are showing your screen')).not.toBeInTheDocument();
  expect(showButton()).toBeVisible();
});

test('while someone shows a screen, the others see whose it is and wait with theirs', async () => {
  const { user, line } = await joinMeeting();
  const alone = [participantOf('7'), participantOf('8')];
  line.show({
    participants: [participantOf('7'), participantOf('8', { screen: <i>The board</i> })],
  });

  const shown = await screen.findByRole('figure', { name: 'Shown by Jonas Weiß' });
  expect(within(shown).getByText('The board')).toBeVisible();
  expect(await people()).toEqual(['MMYou', 'JWJonas Weiß']);
  expect(showButton()).toHaveAttribute('aria-disabled', 'true');
  expect(showButton()).toHaveAccessibleDescription(
    'Jonas Weiß is showing a screen. You can show yours after it.',
  );
  await user.click(showButton());
  expect(line.screenTurns).toEqual([]);

  line.show({ participants: alone });
  expect(screen.queryByRole('figure')).not.toBeInTheDocument();
  expect(showButton()).not.toHaveAttribute('aria-disabled', 'true');
});

test('two who showed their screens at the same moment are both seen', async () => {
  const { line } = await joinMeeting();
  line.show({
    participants: [
      participantOf('7'),
      participantOf('8', { screen: <i>The board</i> }),
      participantOf('99', { screen: <i>The plan</i> }),
    ],
    ownScreen: { ...ownScreen, isOn: true },
  });

  expect(await screen.findByRole('figure', { name: 'Shown by Jonas Weiß' })).toBeVisible();
  expect(await screen.findByRole('figure', { name: 'Shown by Someone who left' })).toBeVisible();
  expect(screen.getByText('You are showing your screen')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Stop showing' })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

test.each([
  { problem: 'not-given', words: /Nothing is shown\. .* allow your browser to record the screen/ },
  { problem: 'failed', words: 'Your screen didn’t show. Try again.' },
] as const)('a screen that is not shown ($problem) says so in the call', async (given) => {
  const { line } = await joinMeeting();

  line.show({ ownScreen: { ...ownScreen, problem: given.problem } });

  expect(screen.getByRole('alert')).toHaveTextContent(given.words);
  expect(showButton()).not.toHaveAttribute('aria-disabled', 'true');
});

test('once someone else shows a screen, the user is told that, not to try again', async () => {
  const { line } = await joinMeeting();
  line.show({ ownScreen: { ...ownScreen, problem: 'not-given' } });

  line.show({
    participants: [participantOf('7'), participantOf('8', { screen: <i>The board</i> })],
  });

  expect(await screen.findByText(/^Jonas Weiß is showing a screen\. You can/)).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Jonas Weiß is showing a screen.');
});

test('without a connection a screen is not shown anew, and can be stopped', async () => {
  const { line } = await joinMeeting();

  line.show({ connection: 'reconnecting' });
  expect(showButton()).toHaveAttribute('aria-disabled', 'true');

  line.show({ ownScreen: { ...ownScreen, isOn: true } });
  expect(screen.getByRole('button', { name: 'Stop showing' })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

test('where the browser cannot show a screen, those of the others are still seen', async () => {
  const { line } = await joinMeeting();

  line.show({
    participants: [participantOf('7'), participantOf('8', { screen: <i>The board</i> })],
    ownScreen: undefined,
  });

  expect(await screen.findByRole('figure', { name: 'Shown by Jonas Weiß' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Show screen' })).not.toBeInTheDocument();
  expect(screen.queryByText(/You can show yours/)).not.toBeInTheDocument();
});

test('a browser that keeps the call silent is told to play it', async () => {
  const { user, line } = await joinMeeting();
  line.show({ isSoundBlocked: true });

  await user.click(screen.getByRole('button', { name: 'Turn sound on' }));

  expect(line.isSoundAllowed).toBe(true);
});

test('whoever leaves is out, with the camera off, and may join again', async () => {
  const { user, devices, line } = openMeeting();
  await joinButton();
  await user.click(screen.getByRole('button', { name: 'Turn camera on' }));
  await user.click(await joinButton());

  await user.click(await screen.findByRole('button', { name: 'Leave' }));

  expect(await screen.findByText('You left the meeting.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Design review' })).toHaveFocus();
  expect(line.isConnected).toBe(false);
  expect(screen.getByText('Your camera is off')).toBeVisible();
  await waitFor(() => {
    expect(devices.running).toBe(0);
  });
  await user.click(await joinButton());
  await screen.findByRole('button', { name: 'Leave' });
  expect(line.isConnected).toBe(true);
});

test('going to another page hangs up', async () => {
  const { router, line } = await joinMeeting();

  await router.navigate({ to: '/workspaces/$workspaceId/tasks', params: { workspaceId } });

  await screen.findByRole('heading', { name: 'Tasks' });
  expect(line.isConnected).toBe(false);
});

test.each([
  { cut: 'taken-over', words: 'You joined from another tab or device, so the call closed here.' },
  {
    cut: 'lost',
    words: 'The connection to the call was lost. Check your network and join again.',
  },
  {
    cut: 'not-loaded',
    words: 'The call didn’t load. Check your network, reload the page and join again.',
  },
  { cut: 'not-connected', words: 'The call didn’t connect. Check your network and join again.' },
  { cut: 'not-let-in', words: 'The call didn’t let you in. Try again in a minute.' },
] as const)('a call that is over for the user says why: $cut', async ({ cut, words }) => {
  const { user, line } = await joinMeeting();

  line.cut(cut);

  expect(await screen.findByText(words)).toBeVisible();
  await user.click(await joinButton());
  expect(await screen.findByRole('button', { name: 'Leave' })).toBeVisible();
  expect(screen.queryByText(words)).not.toBeInTheDocument();
});

test('a full call says how many it holds', async () => {
  const { line } = await joinMeeting({ limits });

  line.cut('not-let-in');

  expect(await screen.findByText(/It may be full: it holds 10\./)).toBeVisible();
  expect(screen.getByText('Up to 40 min and 10 people')).toBeVisible();
});

test.each([
  { endedAt: '2026-12-20T14:20', words: 'The meeting was ended for everyone.' },
  {
    endedAt: '2026-12-20T14:45:03',
    words: 'The time is up: the meeting has reached its limit.',
  },
])('a call that ends for everyone at $endedAt says why', async ({ endedAt, words }) => {
  const { session, meeting, line } = await joinMeeting({ limits, creatorId: '8' });
  expect(screen.queryByRole('button', { name: 'End for everyone' })).not.toBeInTheDocument();
  session.meet.end(meeting.id, endedAt);

  line.cut('ended');

  expect(await screen.findByText(words)).toBeVisible();
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Join meeting' })).not.toBeInTheDocument();
  });
  expect(screen.queryByText('Now')).not.toBeInTheDocument();
});

test('the one who started the meeting ends it from the call', async () => {
  const { user, session, line } = await joinMeeting();

  await user.click(screen.getByRole('button', { name: 'End for everyone' }));
  const question = await screen.findByRole('alertdialog');
  await user.click(within(question).getByRole('button', { name: 'End for everyone' }));
  await waitFor(() => {
    expect(session.meet.ends).toBe(1);
  });
  line.cut('ended');

  expect(await screen.findByText('The meeting was ended for everyone.')).toBeVisible();
  expect(await screen.findByText('Dec 20, 14:40 (35 min)')).toBeVisible();
  expect(line.isConnected).toBe(false);
});

test('a meeting that ended before the user joined is shown as it ended', async () => {
  const { user, session, meeting, line } = openMeeting();
  await joinButton();
  session.meet.end(meeting.id, '2026-12-20T14:20');

  await user.click(await joinButton());

  expect(await screen.findByText('Dec 20, 14:20 (15 min)')).toBeVisible();
  expect(line.entries).toEqual([]);
});

test('a meeting out of reach by the time the user joins is not here', async () => {
  const { user, session, line } = openMeeting();
  await joinButton();
  session.meet.meetings = [];

  await user.click(await joinButton());

  expect(
    await screen.findByRole('heading', { name: 'This meeting isn’t here, or you can’t see it' }),
  ).toBeVisible();
  expect(line.entries).toEqual([]);
});

test.each(['unavailable', 'unreachable'] as const)(
  'when Meet is %s, the user stays before the call and tries again',
  async (answer) => {
    const { user, session } = openMeeting();
    await joinButton();
    session.meet.changesAnswer = answer;

    await user.click(await joinButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Workspace isn’t answering. Try again.',
    );
    session.meet.changesAnswer = 'served';
    await user.click(await joinButton());

    expect(await screen.findByRole('button', { name: 'Leave' })).toBeVisible();
  },
);

test('a microphone muted while Meet is still answering stays muted in the call', async () => {
  const { user, session, line } = openMeeting();
  const answer = Promise.withResolvers<void>();
  session.meet.changesHeldUntil = answer.promise;
  await user.click(await joinButton());

  await user.click(screen.getByRole('button', { name: 'Mute' }));
  answer.resolve();

  await screen.findByRole('button', { name: 'Leave' });
  await waitFor(() => {
    expect(line.entries.map(({ devices }) => devices.microphone.isOn)).toEqual([false]);
  });
});

test('the device the browser has chosen is the one that is named', async () => {
  const session = playMonolith('signed-in');
  playDevices().usual.audio = 'headset';
  const meeting = meetingOf({ workspaceId });
  session.meet.meetings = [meeting];
  open(`/workspaces/${workspaceId}/meetings/${meeting.id}`);

  expect(await screen.findByLabelText('Microphone')).toHaveDisplayValue('Headset');
});

test('a chosen microphone that is unplugged gives way to the one the browser has', async () => {
  const { user, devices, line } = openMeeting();
  await user.selectOptions(await screen.findByLabelText('Microphone'), 'Headset');
  await user.click(screen.getByRole('button', { name: 'Mute' }));
  const headset = devices.devices.findIndex(({ deviceId }) => deviceId === 'headset');
  devices.devices.splice(headset, 1, deviceOf('audioinput', 'spare', 'Spare microphone'));

  await user.click(screen.getByRole('button', { name: 'Unmute' }));

  expect(await screen.findByRole('option', { name: 'Spare microphone' })).toBeInTheDocument();
  expect(screen.getByLabelText('Microphone')).toHaveDisplayValue('Desk microphone');
  expect(screen.queryByText(/No microphone was found/)).not.toBeInTheDocument();
  await user.click(await joinButton());
  await screen.findByRole('button', { name: 'Leave' });
  expect(line.entries[0]?.devices.microphone).toEqual({ isOn: true, deviceId: undefined });
});

test('a chosen microphone that is unplugged with no other left is said to be missing', async () => {
  const { user, devices, line } = openMeeting();
  await user.selectOptions(await screen.findByLabelText('Microphone'), 'Headset');
  await user.click(screen.getByRole('button', { name: 'Mute' }));
  devices.devices = [];

  await user.click(screen.getByRole('button', { name: 'Unmute' }));

  expect(await screen.findByText(/No microphone was found\. Connect one/)).toBeVisible();
  expect(screen.queryByLabelText('Microphone')).not.toBeInTheDocument();
  await user.click(await joinButton());
  await screen.findByRole('button', { name: 'Leave' });
  expect(line.entries[0]?.devices.microphone).toEqual({ isOn: false, deviceId: undefined });
});

test('a call cut before Meet has written the end down is shown as ended, then as Meet says', async () => {
  const { session, meeting, line } = await joinMeeting({ limits, creatorId: '8' });

  line.cut('ended');
  expect(await screen.findByText('The meeting has ended.')).toBeVisible();
  await waitFor(() => {
    expect(screen.queryByText('Now')).not.toBeInTheDocument();
  });
  expect(screen.queryByText(/^Dec 28/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Join meeting' })).not.toBeInTheDocument();
  session.meet.end(meeting.id, '2026-12-20T14:20');

  expect(await screen.findByText('Dec 20, 14:20 (15 min)', {}, { timeout: 3000 })).toBeVisible();
  expect(screen.getByText('The meeting was ended for everyone.')).toBeVisible();
});

test('someone who joined the workspace during the call is called by their name', async () => {
  const { session, line } = await joinMeeting();
  session.members = [...session.members, memberOf(workspaceId, '12', 'Olena Bondar')];

  line.show({ participants: [participantOf('7'), participantOf('12')] });

  expect(await screen.findByText('Olena Bondar')).toBeVisible();
});

const failToLoad = () => Promise.reject(new TypeError('Failed to fetch'));
const UnloadedLine = (props: LineProps) => <LoadedLine load={failToLoad} {...props} />;

test('a call whose code does not come leads back to the devices', async () => {
  const session = playMonolith('signed-in');
  playDevices();
  const meeting = meetingOf({ workspaceId });
  session.meet.meetings = [meeting];
  const { user } = open(`/workspaces/${workspaceId}/meetings/${meeting.id}`, (app) => (
    <LineContext.Provider value={UnloadedLine}>{app}</LineContext.Provider>
  ));

  await user.click(await joinButton());

  expect(await screen.findByText(/The call didn’t load\./)).toBeVisible();
  expect(await joinButton()).toBeVisible();
});
