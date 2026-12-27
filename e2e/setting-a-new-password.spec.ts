import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { marta } from './user';

const mailpit = 'http://localhost:8025';

/** The secret in the link of the letter this address has received. */
async function resetSecret(request: APIRequestContext, email: string): Promise<string> {
  const query = encodeURIComponent(`to:"${email}" subject:"Set a new password"`);
  let secret: string | undefined;
  await expect(async () => {
    const letter = await request.get(`${mailpit}/view/latest.txt?query=${query}`);
    secret = /\/reset-password#(\w+)/.exec(await letter.text())?.[1];
    expect(secret).toBeDefined();
  }).toPass({ timeout: 15_000 });
  return secret ?? '';
}

test('a user registers, forgets the password and sets a new one from the letter', async ({
  page,
  request,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const newPassword = 'maple-lantern-orbit-58';

  await page.goto('/?from=friend');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Name').fill(marta.name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(marta.password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Workspaces' })).toBeVisible();
  await expect(page).toHaveURL('/?from=friend');

  await page.getByRole('button', { name: marta.name }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page.getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  const link = `/reset-password#${await resetSecret(request, email)}`;
  await page.goto(link);
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Set the password' }).click();
  await expect(page.getByText('Your password is changed.')).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(newPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Workspaces' })).toBeVisible();

  await page.goto(link);
  await page.getByLabel('New password').fill(newPassword);
  await page.getByRole('button', { name: 'Set the password' }).click();
  await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible();
});
