import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { jonas, marta, signInToApi } from './user';

async function openStudio(page: Page) {
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
}

const task = (page: Page, title: string) => page.getByRole('link', { name: title });

test('a user finds a task, opens it and sends a link to it', async ({ page }) => {
  await openStudio(page);
  await expect(task(page, 'Fix the login')).toBeVisible();

  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('camera');
  await page.keyboard.press('Enter');
  await expect(task(page, 'Fix the login')).toBeHidden();
  await task(page, 'Order a camera').click();
  await expect(page.getByText('For the product photos.')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Order a camera' })).toBeFocused();
  await expect(page.getByRole('searchbox')).toHaveValue('camera');
  await page.keyboard.press('Escape');
  await expect(task(page, 'Order a camera')).toBeFocused();
});

test('a workspace of someone else is not here', async ({ page }) => {
  await signInToApi(page.request, jonas);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  const theirs = page.url();

  await signInToApi(page.request, marta);
  await page.goto(theirs);

  await expect(
    page.getByRole('heading', { name: 'This page isn’t here, or you can’t see it' }),
  ).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`tasks are accessible in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const findings = async () => (await new AxeBuilder({ page }).analyze()).violations;

    await openStudio(page);
    await expect(task(page, 'Fix the login')).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.getByRole('button', { name: 'Harbor Studio' }).click();
    await expect(page.getByRole('menuitem', { name: 'Personal' })).toBeVisible();
    expect(await findings()).toEqual([]);
    await page.keyboard.press('Escape');

    await task(page, 'Order a camera').click();
    await expect(page.getByText('For the product photos.')).toBeVisible();
    expect(await findings()).toEqual([]);
  });
}

test('tasks and an open task fit the narrowest screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);

  await openStudio(page);
  await expect(task(page, 'Fix the login')).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(320);

  await task(page, 'Fix the login').click();
  await expect(page.getByRole('heading', { name: 'Fix the login' })).toBeVisible();
  await expect(page.getByRole('searchbox')).toBeHidden();
  await expect(page.getByRole('link', { name: 'My tasks' })).toBeHidden();
  expect(await width()).toBeLessThanOrEqual(320);

  await page.goBack();
  await expect(page.getByRole('searchbox')).toBeVisible();
});
