import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { marta, signInToApi } from './user';

test('an owner invites someone, and cancels the invitation', async ({ page }) => {
  const email = `anna-${Date.now()}@example.com`;
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await page.getByRole('link', { name: 'Members' }).click();
  await page.getByRole('link', { name: 'Invite people' }).click();

  const form = page.getByRole('region', { name: 'Invite people' });
  await expect(form.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await page.keyboard.type(email);
  await form.getByRole('combobox', { name: 'Role' }).selectOption('Viewer');
  await form.getByRole('button', { name: 'Send invitation' }).click();
  await expect(form.getByRole('status')).toHaveText(`Invitation sent to ${email}.`);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Invite people' })).toBeFocused();
  const row = page.getByRole('listitem').filter({ hasText: email });
  await expect(row).toContainText('Viewer');
  await row.getByRole('button', { name: 'Cancel the invitation' }).click();
  await page.getByRole('button', { name: 'Cancel invitation', exact: true }).click();

  await expect(page.getByText(`The invitation to ${email} is cancelled.`)).toBeVisible();
  await expect(row).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Invitations' })).toBeFocused();
});
