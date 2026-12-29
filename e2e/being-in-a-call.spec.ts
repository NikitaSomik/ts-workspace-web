import { randomUUID } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { marta, olena, signInToApi } from './user';

declare global {
  interface Window {
    /** Every track the page was given by the browser. */
    givenTracks?: MediaStreamTrack[];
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
  });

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

const isSeen = (page: Page, name: string) =>
  expect
    .poll(() =>
      tile(page, name)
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
  await isSeen(page, 'You');

  const guest = await (await browser.newContext()).newPage();
  await hearVoice(guest);
  await watchDevices(guest);
  await signInToApi(guest.request, olena);
  await guest.goto(page.url());
  await expect(guest.getByText('Sound is recorded')).toBeVisible();
  await guest.getByRole('button', { name: 'Turn camera on' }).click();
  await guest.getByRole('button', { name: 'Join meeting' }).click();

  await isSeen(guest, marta.name);
  await isSeen(page, olena.name);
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
