import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { marta, signInToApi } from './user';

test('an owner finds themselves among the members of a workspace', async ({ page }) => {
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await page.getByRole('link', { name: 'Members' }).click();

  await expect(page.getByRole('heading', { name: 'Members' })).toBeFocused();
  const row = page.getByRole('listitem').filter({ hasText: marta.name });
  await expect(row).toContainText(marta.email);
  await expect(row).toContainText('Owner');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
