import { expect, test, type APIResponse } from '@playwright/test';
import { jonas, marta, signInToApi } from './user';

// A workspace is made by a user who exists already.
test.describe.configure({ mode: 'serial' });

for (const user of [marta, jonas]) {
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
  if (await studio.isVisible()) {
    return;
  }

  await accepted(request.post('/api/v1/workspaces', { data: { name: 'Harbor Studio' } }));
  await page.goto('/');
  await studio.click();
  await expect(tasksPage).toBeVisible();
  const tasks = `/api/v1${new URL(page.url()).pathname}`;
  await accepted(request.post(tasks, { data: { title: 'Fix the login' } }));
  await accepted(
    request.post(tasks, {
      data: { title: 'Order a camera', description: 'For the product photos.' },
    }),
  );
});

async function accepted(sending: Promise<APIResponse>) {
  const answer = await sending;
  expect(answer.ok(), await answer.text()).toBe(true);
}
