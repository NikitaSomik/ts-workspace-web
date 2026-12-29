import { expect, test, type APIResponse } from '@playwright/test';
import { latestSecret, secretFromLetter } from './letters';
import { jonas, marta, olena, signInToApi } from './user';

// A workspace is made by a user who exists already.
test.describe.configure({ mode: 'serial' });

for (const user of [marta, jonas, olena]) {
  // The monolith counts every registration against ten an hour for an address, a refused one
  // too, so a user is registered only when they do not exist yet.
  test(`${user.name} exists`, async ({ request }) => {
    const signIn = await signInToApi(request, user);
    if (signIn.status() === 204) {
      return;
    }

    await accepted(request.post('/api/v1/auth/register', { data: user }));
  });
}

test('Marta Müller has a second workspace with tasks', async ({ page }) => {
  const { request } = page;
  const studio = page.getByRole('link', { name: 'Harbor Studio' });
  const tasksPage = page.getByRole('heading', { name: 'Tasks' });
  await signInToApi(request, marta);
  await page.goto('/');
  await expect(studio.or(tasksPage)).toBeVisible();
  if (await tasksPage.isVisible()) {
    await accepted(request.post('/api/v1/workspaces', { data: { name: 'Harbor Studio' } }));
    await page.goto('/');
  }

  await studio.click();
  await expect(tasksPage).toBeVisible();
  await expect(page.getByText('Loading…')).toBeHidden();
  const tasks = `/api/v1${new URL(page.url()).pathname}`;
  const ensure = async (task: { title: string; description?: string }) => {
    if (await page.getByRole('link', { name: task.title }).isHidden()) {
      await accepted(request.post(tasks, { data: task }));
    }
  };
  await ensure({ title: 'Fix the login' });
  await ensure({ title: 'Order a camera', description: 'For the product photos.' });
});

test('Olena Bondar is a member of Harbor Studio', async ({ page, browser }) => {
  const members = page.getByRole('listitem');
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await page.getByRole('link', { name: 'Members' }).click();
  await expect(members.filter({ hasText: marta.email })).toBeVisible();
  if (await members.filter({ hasText: olena.name }).isVisible()) {
    return;
  }

  const invitation = { to: olena.email, page: 'invitation' } as const;
  const earlier = await latestSecret(page.request, invitation);
  // A run that was stopped may have left the invitation unanswered, and a second is refused.
  const sendAgain = page.getByRole('button', { name: `Send again to ${olena.email}` });
  await expect(page.getByRole('heading', { name: 'Invitations' })).toBeVisible();
  await expect(page.getByText('Loading…')).toBeHidden();
  if (await sendAgain.isVisible()) {
    await sendAgain.click();
    await expect(page.getByText('Sent again.')).toBeVisible();
  } else {
    await page.getByRole('link', { name: 'Invite people' }).click();
    await page.getByRole('textbox', { name: 'Email' }).fill(olena.email);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(page.getByText(`Invitation sent to ${olena.email}.`)).toBeVisible();
  }
  const secret = await secretFromLetter(page.request, { ...invitation, after: earlier });
  const guest = await (await browser.newContext()).newPage();
  await signInToApi(guest.request, olena);
  await guest.goto(`/invitation#${secret}`);
  await guest.getByRole('button', { name: 'Accept' }).click();
  await expect(guest.getByRole('heading', { name: 'Tasks' })).toBeVisible();
});

async function accepted(sending: Promise<APIResponse>) {
  const answer = await sending;
  expect(answer.ok(), await answer.text()).toBe(true);
}
