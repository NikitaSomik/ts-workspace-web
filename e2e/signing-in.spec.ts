import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { marta } from './user';

async function signIn(page: Page, password = marta.password) {
  await page.getByLabel('Email').fill(marta.email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const homePage = (page: Page) => page.getByRole('heading', { name: 'Workspaces' });

test('a user signs in, comes back to the page asked for and signs out', async ({ page }) => {
  await page.goto('/?from=email');
  await signIn(page);
  await expect(homePage(page)).toBeVisible();
  await expect(page).toHaveURL('/?from=email');

  await page.reload();
  await page.getByRole('button', { name: marta.name }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/sign-in');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/sign-in');
  await signIn(page, 'wrong');

  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
});

test('a session without its access token is refreshed unnoticed', async ({ page, context }) => {
  await page.goto('/sign-in');
  await signIn(page);
  await expect(homePage(page)).toBeVisible();

  await context.clearCookies({ name: 'access_token' });
  await page.reload();

  await expect(homePage(page)).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`every screen is accessible in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const findings = async () => (await new AxeBuilder({ page }).analyze()).violations;

    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Enter your password.')).toBeVisible();
    expect(await findings()).toEqual([]);

    await signIn(page);
    await expect(homePage(page)).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.getByRole('button', { name: marta.name }).click();
    await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/register');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/sign-in?notice=password-changed');
    await expect(page.getByRole('status')).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/forgot-password');
    await expect(page.getByRole('button', { name: 'Send the link' })).toBeVisible();
    expect(await findings()).toEqual([]);

    // Answered here: the monolith allows ten letters an hour, and only the page matters.
    await page.route('**/password-reset-links', (route) => route.fulfill({ status: 202 }));
    await page.getByLabel('Email').fill(marta.email);
    await page.getByRole('button', { name: 'Send the link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/reset-password#cut-short');
    await expect(page.getByRole('button', { name: 'Set the password' })).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.goto('/nothing-here');
    await expect(page.getByRole('heading', { name: 'There’s no page here' })).toBeVisible();
    expect(await findings()).toEqual([]);
  });
}

test('a chosen theme wins over the device’s and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/sign-in');
  await signIn(page);
  await page.getByRole('button', { name: marta.name }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();

  await page.reload();

  await expect(homePage(page)).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('background-color', 'oklch(0.145 0 0)');
});

for (const address of [
  '/sign-in',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/nothing-here',
]) {
  test(`${address} fits the narrowest screen without scrolling sideways`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(address);
    await expect(page.getByRole('heading')).toBeVisible();

    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(320);
  });
}

test('the page behind the sign-in fits the narrowest screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/sign-in');
  await signIn(page);
  await expect(homePage(page)).toBeVisible();

  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(320);
});
