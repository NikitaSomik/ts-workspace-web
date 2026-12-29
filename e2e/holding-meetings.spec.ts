import { randomUUID } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { jonas, signInToApi } from './user';

const accessibilityOf = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations;

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('a user starts a meeting, finds it in the list and ends it', async ({ page }) => {
  const name = `Weekly sync ${randomUUID()}`;
  await signInToApi(page.request, jonas);
  await page.goto('/');
  await page.getByRole('link', { name: 'Meetings' }).click();
  await expect(page.getByRole('heading', { name: 'Meetings' })).toBeFocused();

  await page.getByRole('link', { name: 'Start a meeting' }).click();
  await expect(page.getByLabel('Name (optional)')).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.getByLabel('Language spoken').selectOption('German');
  expect(await accessibilityOf(page)).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await accessibilityOf(page)).toEqual([]);
  await page.getByRole('button', { name: 'Start meeting' }).click();

  await expect(page.getByRole('heading', { name })).toBeFocused();
  await expect(page.getByText('Sound is recorded, in German')).toBeVisible();
  expect(await accessibilityOf(page)).toEqual([]);
  await page.goBack();
  await page.getByRole('region', { name: 'Now' }).getByRole('link', { name }).click();

  await page.getByRole('button', { name: 'End for everyone' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'End for everyone' }).click();

  await expect(page.getByRole('main').getByRole('status')).toHaveText('Ended');
  await expect(page.getByRole('heading', { name })).toBeFocused();
  await expect(page.getByRole('button', { name: 'End for everyone' })).toBeHidden();
  await page.getByRole('link', { name: 'All meetings' }).click();
  await expect(
    page.getByRole('region', { name: 'Ended' }).getByRole('link', { name }),
  ).toBeVisible();
  expect(await accessibilityOf(page)).toEqual([]);
});

test('the meetings fit a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signInToApi(page.request, jonas);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Members' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: 'Meetings' }).click();
  await page.getByRole('link', { name: 'Start a meeting' }).click();
  await page.getByLabel('Name (optional)').fill('W'.repeat(200));
  await page.getByRole('button', { name: 'Start meeting' }).click();
  const end = page.getByRole('button', { name: 'End for everyone' });
  await expect(end).toBeVisible();

  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: 'All meetings' }).click();
  await expect(page.getByRole('region', { name: 'Now' })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
