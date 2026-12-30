import { randomUUID } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { marta, olena, signInToApi } from './user';

declare global {
  interface Window {
    /** Every track the page was given by the browser. */
    givenTracks?: MediaStreamTrack[];
    /** Ends the user's choice of a screen, when it is held. */
    chooseScreen?: () => void;
    /** Whether the next track is to be held on its way to the others, or is. */
    publishing?: 'to be held' | 'held';
  }
}

test.use({
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

const accessibilityOf = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations;

const watchDevices = (page: Page) =>
  page.addInitScript(() => {
    const given: MediaStreamTrack[] = [];
    window.givenTracks = given;
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (what) => {
      const stream = await ask(what);
      given.push(...stream.getTracks());
      return stream;
    };
    const askForScreen = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getDisplayMedia = async (what) => {
      const stream = await askForScreen(what);
      given.push(...stream.getTracks());
      return stream;
    };
  });

/** The user takes their time to choose what to show. */
const holdChoice = (page: Page) =>
  page.evaluate(() => {
    const choice = new Promise<void>((resolve) => {
      window.chooseScreen = resolve;
    });
    const ask = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getDisplayMedia = async (what) => {
      await choice;
      return ask(what);
    };
  });

/** What is published gets as far as the server's answer and stays there, once it is to be held. */
const letPublishingBeHeld = (page: Page) =>
  page.addInitScript(() => {
    window.RTCPeerConnection = class extends RTCPeerConnection {
      override setRemoteDescription(description: RTCSessionDescriptionInit) {
        if (window.publishing === undefined || description.type !== 'answer') {
          return super.setRemoteDescription(description);
        }
        window.publishing = 'held';
        return new Promise<void>(() => undefined);
      }
    };
  });

const choose = async (page: Page, { tracksBefore }: { tracksBefore: number }) => {
  await page.evaluate(() => {
    window.chooseScreen?.();
  });
  await expect.poll(() => countTracks(page)).toBe(tracksBefore + 1);
};

const countTracks = (page: Page) => page.evaluate(() => window.givenTracks?.length ?? 0);

/** The browser's own fake sound is a beep, which it takes for noise and leaves out. */
const hearVoice = (page: Page) =>
  page.addInitScript(() => {
    const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (what) => {
      if (what?.audio === undefined || what.audio === false) {
        return ask(what);
      }
      const context = new AudioContext();
      const voice = context.createOscillator();
      const microphone = context.createMediaStreamDestination();
      voice.connect(microphone);
      voice.start();
      await context.resume();
      // The browser may run the scripts of a page in any order, so the other one may not see this.
      window.givenTracks?.push(...microphone.stream.getTracks());
      return microphone.stream;
    };
  });

/** The microphone and the camera are really off, not only shown so. */
const everyDeviceIsLetGo = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => window.givenTracks?.map(({ readyState }) => readyState)))
    .not.toContain('live');

const tile = (page: Page, name: string) =>
  page.getByRole('list', { name: 'In the call' }).getByRole('listitem').filter({ hasText: name });

const screenOf = (page: Page, name: string) =>
  page.getByRole('figure', { name: `Shown by ${name}` });

const isSeen = (shown: Locator) =>
  expect
    .poll(() =>
      shown
        .locator('video')
        .evaluateAll((videos: HTMLVideoElement[]) =>
          videos.some((video) => video.videoWidth > 0 && video.currentTime > 0),
        ),
    )
    .toBe(true);

async function startMeeting(page: Page, name: string) {
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await page.getByRole('link', { name: 'Meetings' }).click();
  await page.getByRole('link', { name: 'Start a meeting' }).click();
  await page.getByLabel('Name (optional)').fill(name);
  await page.getByRole('checkbox', { name: 'Record it for a transcript' }).check();
  await page.getByRole('button', { name: 'Start meeting' }).click();
  await expect(page.getByRole('heading', { name })).toBeFocused();
}

async function endForEveryone(page: Page) {
  await page.getByRole('button', { name: 'End for everyone' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'End for everyone' }).click();
}

test('two people meet, see each other, and one ends it for both', async ({ page, browser }) => {
  test.slow();
  const name = `Design review ${randomUUID()}`;
  await watchDevices(page);
  await startMeeting(page, name);
  await page.getByRole('button', { name: 'Turn camera on' }).click();
  await expect(page.getByLabel('Your camera')).toBeVisible();
  expect(await accessibilityOf(page)).toEqual([]);
  await page.getByRole('button', { name: 'Join meeting' }).click();

  await expect(page.getByText('Only you are here.')).toBeVisible();
  await expect(page.getByText('Sound is recorded')).toBeVisible();
  await isSeen(tile(page, 'You'));
  await expect(tile(page, 'You').getByText('You')).toBeInViewport({ ratio: 1 });

  const guest = await (await browser.newContext()).newPage();
  await hearVoice(guest);
  await watchDevices(guest);
  await signInToApi(guest.request, olena);
  await guest.goto(page.url());
  await expect(guest.getByText('Sound is recorded')).toBeVisible();
  await guest.getByRole('button', { name: 'Turn camera on' }).click();
  await guest.getByRole('button', { name: 'Join meeting' }).click();

  await isSeen(tile(guest, marta.name));
  await isSeen(tile(page, olena.name));
  await expect(page.getByText('Only you are here.')).toBeHidden();
  await expect(tile(page, olena.name)).toContainText('Speaking');
  expect(await accessibilityOf(page)).toEqual([]);

  await guest.getByRole('button', { name: 'Mute' }).click();
  await expect(tile(page, olena.name)).toContainText('Muted');
  await guest.getByRole('button', { name: 'Turn camera off' }).click();
  await expect(tile(page, olena.name).locator('video')).toBeHidden();
  await guest.getByRole('button', { name: 'Leave' }).click();
  await expect(guest.getByText('You left the meeting.')).toBeVisible();
  await expect(page.getByText('Only you are here.')).toBeVisible();
  await everyDeviceIsLetGo(guest);
  await guest.getByRole('button', { name: 'Join meeting' }).click();
  await expect(tile(page, olena.name)).toBeVisible();

  await expect(guest.getByRole('button', { name: 'End for everyone' })).toBeHidden();
  await endForEveryone(page);

  await expect(guest.getByText('The meeting was ended for everyone.')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Join meeting' })).toBeHidden();
  await expect(page.getByRole('heading', { name })).toBeFocused();
  await everyDeviceIsLetGo(page);
  await everyDeviceIsLetGo(guest);
});

test('one shows a screen, the other sees it, and it is let go in every way it ends', async ({
  page,
  browser,
}) => {
  test.slow();
  const name = `Planning ${randomUUID()}`;
  await watchDevices(page);
  await startMeeting(page, name);
  await page.getByRole('button', { name: 'Mute' }).click();
  await page.getByRole('button', { name: 'Join meeting' }).click();
  const guest = await (await browser.newContext()).newPage();
  await signInToApi(guest.request, olena);
  await guest.goto(page.url());
  await guest.getByRole('button', { name: 'Join meeting' }).click();
  await expect(tile(page, olena.name)).toBeVisible();

  await page.getByRole('button', { name: 'Show screen' }).click();

  await expect(page.getByText('You are showing your screen', { exact: true })).toBeVisible();
  await isSeen(screenOf(guest, marta.name));
  await expect(guest.getByRole('button', { name: 'Show screen' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  expect(await accessibilityOf(guest)).toEqual([]);
  await guest.setViewportSize({ width: 320, height: 568 });
  await isSeen(screenOf(guest, marta.name));
  expect(await accessibilityOf(guest)).toEqual([]);
  await page.getByRole('button', { name: 'Stop showing' }).click();
  await expect(screenOf(guest, marta.name)).toBeHidden();
  await everyDeviceIsLetGo(page);

  // What the browser's own "Stop sharing" does to the page.
  await page.getByRole('button', { name: 'Show screen' }).click();
  await isSeen(screenOf(guest, marta.name));
  await page.evaluate(() => {
    for (const track of window.givenTracks ?? []) {
      track.stop();
      track.dispatchEvent(new Event('ended'));
    }
  });
  await expect(screenOf(guest, marta.name)).toBeHidden();
  await expect(page.getByText('You are showing your screen', { exact: true })).toBeHidden();

  await page.getByRole('button', { name: 'Show screen' }).click();
  await isSeen(screenOf(guest, marta.name));
  await page.getByRole('button', { name: 'Leave' }).click();
  await expect(screenOf(guest, marta.name)).toBeHidden();
  await everyDeviceIsLetGo(page);

  await page.getByRole('button', { name: 'Join meeting' }).click();
  await page.getByRole('button', { name: 'Show screen' }).click();
  await isSeen(screenOf(guest, marta.name));
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Meetings' })).toBeVisible();
  await expect(screenOf(guest, marta.name)).toBeHidden();
  await everyDeviceIsLetGo(page);

  await page.goForward();
  await page.getByRole('button', { name: 'Join meeting' }).click();
  await page.getByRole('button', { name: 'Show screen' }).click();
  await isSeen(screenOf(guest, marta.name));
  await endForEveryone(page);
  await expect(page.getByRole('heading', { name })).toBeFocused();
  await everyDeviceIsLetGo(page);
});

test('a screen chosen too late is not shown', async ({ page, browser }) => {
  test.slow();
  await watchDevices(page);
  await startMeeting(page, `Retrospective ${randomUUID()}`);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: 'Join meeting' }).click();
  await page.getByRole('button', { name: 'Show screen' }).click();
  await expect(page.getByText('You are showing your screen', { exact: true })).toBeVisible();
  const guest = await (await browser.newContext()).newPage();
  await watchDevices(guest);
  await signInToApi(guest.request, olena);
  await guest.goto(page.url());
  await guest.getByRole('button', { name: 'Mute' }).click();
  await guest.getByRole('button', { name: 'Join meeting' }).click();
  await expect(tile(page, olena.name)).toBeVisible();
  // The people have just outgrown their row.
  expect(await accessibilityOf(page)).toEqual([]);
  await page.getByRole('button', { name: 'Stop showing' }).click();
  await expect(screenOf(guest, marta.name)).toBeHidden();

  await holdChoice(guest);
  await guest.getByRole('button', { name: 'Show screen' }).click();
  await page.getByRole('button', { name: 'Show screen' }).click();
  await isSeen(screenOf(guest, marta.name));
  await choose(guest, { tracksBefore: await countTracks(guest) });
  await everyDeviceIsLetGo(guest);
  await expect(guest.getByText(`${marta.name} is showing a screen. You can`)).toBeVisible();
  await expect(screenOf(page, olena.name)).toBeHidden();
  await page.getByRole('button', { name: 'Stop showing' }).click();

  await holdChoice(guest);
  await guest.getByRole('button', { name: 'Show screen' }).click();
  await guest.getByRole('button', { name: 'Leave' }).click();
  await expect(guest.getByText('You left the meeting.')).toBeVisible();
  await choose(guest, { tracksBefore: await countTracks(guest) });
  await everyDeviceIsLetGo(guest);

  // The browser's own "Stop sharing", pressed before the others could see anything.
  await page.evaluate(() => {
    const ask = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getDisplayMedia = async (what) => {
      const stream = await ask(what);
      setTimeout(() => {
        stream.getTracks().forEach((track) => track.stop());
      });
      return stream;
    };
  });
  await page.getByRole('button', { name: 'Show screen' }).click();
  await expect(page.getByRole('button', { name: 'Show screen' })).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.getByText('You are showing your screen', { exact: true })).toBeHidden();
  await endForEveryone(page);
});

for (const { device, button } of [
  { device: 'screen', button: 'Show screen' },
  { device: 'camera', button: 'Turn camera on' },
]) {
  test(`a ${device} is let go when the meeting ends while it is being published`, async ({
    page,
    browser,
  }) => {
    test.slow();
    await startMeeting(page, `Review ${randomUUID()}`);
    await page.getByRole('button', { name: 'Join meeting' }).click();
    const guest = await (await browser.newContext()).newPage();
    await watchDevices(guest);
    await letPublishingBeHeld(guest);
    await signInToApi(guest.request, olena);
    await guest.goto(page.url());
    await guest.getByRole('button', { name: 'Mute' }).click();
    await guest.getByRole('button', { name: 'Join meeting' }).click();
    await expect(tile(page, olena.name)).toBeVisible();

    await guest.evaluate(() => {
      window.publishing = 'to be held';
    });
    const tracksBefore = await countTracks(guest);
    await guest.getByRole('button', { name: button }).click();
    await expect.poll(() => guest.evaluate(() => window.publishing)).toBe('held');
    expect(await countTracks(guest)).toBe(tracksBefore + 1);
    await endForEveryone(page);

    await expect(guest.getByRole('button', { name: button })).toBeHidden();
    await everyDeviceIsLetGo(guest);
  });
}

test('a second tab takes the call over, and going to another page hangs up', async ({
  page,
  context,
}) => {
  await watchDevices(page);
  await startMeeting(page, `Weekly sync ${randomUUID()}`);
  await page.getByRole('button', { name: 'Join meeting' }).click();
  await expect(page.getByText('Only you are here.')).toBeVisible();

  const second = await context.newPage();
  await watchDevices(second);
  await second.goto(page.url());
  await second.getByRole('button', { name: 'Join meeting' }).click();

  await expect(page.getByText(/You joined from another tab or device/)).toBeVisible();
  await everyDeviceIsLetGo(page);
  await expect(second.getByText('Only you are here.')).toBeVisible();

  await page.getByRole('button', { name: 'Join meeting' }).click();
  await expect(second.getByText(/You joined from another tab or device/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Meetings' })).toBeVisible();
  await everyDeviceIsLetGo(page);
  await endForEveryone(second);
  await expect(second.getByRole('button', { name: 'Join meeting' })).toBeHidden();
});
