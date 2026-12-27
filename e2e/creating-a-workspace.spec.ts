import { randomUUID } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { marta, signInToApi } from './user';

// Marta is in several workspaces already, so another one changes no other test's first page. She
// owns a team workspace, so this needs the monolith's plan limits off (`BILLING_LIMITS`).
test('a user creates a workspace from the menu and lands in its tasks', async ({ page }) => {
  const name = `Mobile team ${randomUUID()}`;
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();

  await page.getByRole('button', { name: 'Harbor Studio' }).click();
  await page.getByRole('menuitem', { name: 'New workspace' }).click();
  await expect(page.getByLabel('Name')).toBeFocused();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.type(name);
  await page.goBack();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page).toHaveURL(/\/workspaces\/new$/);
  await page.getByLabel('Name').press('Enter');

  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeFocused();
  await expect(page.getByRole('button', { name })).toBeVisible();
  await expect(page.getByText('No tasks yet')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Harbor Studio' })).toBeVisible();
});
