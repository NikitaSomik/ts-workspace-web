import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { secretFromLetter } from './letters';
import { marta, signInToApi } from './user';

const NOT_HERE = 'This page isn’t here';

/** Notes every heading the page draws from now on, however short its life. */
async function watchHeadings(page: Page): Promise<string[]> {
  const seen: string[] = [];
  page.on('console', (message) => {
    seen.push(message.text());
  });
  await page.evaluate(() => {
    new MutationObserver(() => {
      console.log(document.querySelector('h1')?.textContent);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  return seen;
}

test('someone invited registers from the letter, joins, leaves, joins again and is removed', async ({
  page,
  browser,
  request,
}) => {
  test.slow();
  const name = `Anna ${Date.now()}`;
  const email = `anna-${Date.now()}@example.com`;
  await signInToApi(page.request, marta);
  await page.goto('/');
  await page.getByRole('link', { name: 'Harbor Studio' }).click();
  await page.getByRole('link', { name: 'Members' }).click();
  const membersAddress = page.url();
  const invite = async () => {
    await page.goto(`${membersAddress}/invite`);
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  };
  const row = page.getByRole('listitem').filter({ hasText: name });

  await invite();
  const secret = await secretFromLetter(request, { to: email, page: 'invitation' });
  const anna = await (await browser.newContext()).newPage();
  await anna.goto(`/invitation#${secret}`);
  await expect(anna.getByRole('heading', { name: 'Join Harbor Studio' })).toBeFocused();
  await expect(anna).toHaveURL(/\/invitation$/);
  expect((await new AxeBuilder({ page: anna }).analyze()).violations).toEqual([]);
  await anna.getByRole('link', { name: 'Create account' }).click();
  await expect(anna.getByLabel('Email')).toHaveValue(email);
  await anna.getByLabel('Name').fill(name);
  await anna.getByLabel('Password').fill('maple-lantern-orbit-57');
  await anna.getByRole('button', { name: 'Create account' }).click();
  await anna.getByRole('button', { name: 'Accept' }).click();
  await expect(anna.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  await expect(anna.getByRole('button', { name: 'Harbor Studio' })).toBeVisible();

  await page.goto(membersAddress);
  await row.getByRole('combobox').selectOption('Viewer');
  await page.getByRole('button', { name: 'Make viewer' }).click();
  await expect(row.getByRole('combobox')).toHaveValue('viewer');

  await anna.goto(membersAddress);
  await anna.getByRole('button', { name: 'Leave workspace' }).click();
  const headings = await watchHeadings(anna);
  await anna.getByRole('alertdialog').getByRole('button', { name: 'Leave workspace' }).click();
  await expect(anna).not.toHaveURL(membersAddress);
  await expect(anna.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  expect(headings.filter((heading) => heading.includes(NOT_HERE))).toEqual([]);
  expect(headings).toContain('Tasks');

  await invite();
  const newer = await secretFromLetter(request, { to: email, page: 'invitation', after: secret });
  await anna.goto(`/invitation#${newer}`);
  await anna.getByRole('button', { name: 'Accept' }).click();
  await expect(anna.getByRole('button', { name: 'Harbor Studio' })).toBeVisible();

  await page.goto(membersAddress);
  await row.getByRole('button', { name: `Remove ${name}` }).click();
  await page.getByRole('button', { name: 'Remove member' }).click();
  await expect(page.getByText(`${name} is removed.`)).toBeVisible();
  await expect(row).toBeHidden();
  await anna.reload();
  await expect(anna.getByRole('heading', { name: NOT_HERE })).toBeVisible();
});
