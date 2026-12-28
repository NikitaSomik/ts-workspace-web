import { randomUUID } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { jonas, signInToApi } from './user';

/** Jonas's own workspace: what is written there is in the way of no other test. */
async function openOwnTasks(page: Page) {
  await signInToApi(page.request, jonas);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
}

async function createTask(page: Page, title: string) {
  await page.getByRole('link', { name: 'New task' }).click();
  await expect(page.getByLabel('Title')).toBeFocused();
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: title })).toBeFocused();
}

const panel = (page: Page) => page.getByRole('region', { name: 'Task', exact: true });
const press = (page: Page, name: string) =>
  panel(page).getByRole('button', { name, exact: true }).click();

test('a user creates a task, takes it and brings it to its end', async ({ page }) => {
  const title = `Fix the login ${randomUUID()}`;
  await openOwnTasks(page);
  await createTask(page, title);

  await panel(page).getByLabel('Assignee').selectOption(jonas.name);
  const row = page.getByRole('listitem').filter({ hasText: title });
  await expect(row).toContainText(jonas.name);

  await page.getByRole('link', { name: 'Close task' }).click();
  await expect(panel(page)).toBeHidden();
  const initials = row.getByText('JW', { exact: true });
  await initials.scrollIntoViewIfNeeded();
  const avatar = await initials.boundingBox();
  expect(avatar).not.toBeNull();
  await page.mouse.click((avatar?.x ?? 0) + 5, (avatar?.y ?? 0) + 5);
  await expect(page.getByRole('heading', { name: title })).toBeFocused();

  await press(page, 'Start');
  await press(page, 'Submit for review');
  await press(page, 'Complete');

  await expect(panel(page).getByRole('status')).toHaveText('Completed');
  await expect(
    page.getByRole('region', { name: 'Completed' }).getByRole('link', { name: title }),
  ).toBeVisible();
  await expect(panel(page).getByRole('button')).toHaveText(['Edit', 'Delete']);
  await expect(
    panel(page).getByRole('region', { name: 'History' }).getByRole('listitem'),
  ).toHaveText([
    /^You completed the task/,
    /^You submitted it for review/,
    /^You started the task/,
    /^You took the task/,
    /^You created the task/,
  ]);
});

test('a user edits a task and blocks it with a reason, by the keyboard alone', async ({ page }) => {
  const title = `Order a camera ${randomUUID()}`;
  const { keyboard } = page;
  await openOwnTasks(page);
  await createTask(page, title);
  await panel(page).getByRole('button', { name: 'Edit' }).focus();

  await keyboard.press('Enter');
  await expect(page.getByLabel('Title')).toBeFocused();
  await keyboard.press('Tab');
  await keyboard.type('For the product photos.');
  await keyboard.press('Tab');
  await keyboard.type('02032099');
  await expect(page.getByLabel('Due date (optional)')).toHaveValue('2099-02-03');
  await keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: title })).toBeFocused();
  await expect(panel(page)).toContainText('For the product photos.');
  await expect(panel(page)).toContainText('Feb 3, 2099');

  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await expect(panel(page).getByRole('status')).toBeFocused();
  await expect(panel(page).getByRole('status')).toHaveText('In progress');
  await panel(page).getByRole('button', { name: 'Block' }).press('Enter');
  await expect(page.getByLabel('What is it waiting for?')).toBeFocused();
  await keyboard.type('Waiting for the money');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await expect(panel(page).getByRole('status')).toHaveText('Blocked');
  await expect(panel(page)).toContainText('Waiting for the money');
});

test('a day filled in halfway is refused, not dropped', async ({ page }) => {
  await openOwnTasks(page);
  await page.getByRole('link', { name: 'New task' }).click();
  await page.getByLabel('Title').fill('Fix the login');
  await page.getByLabel('Due date (optional)').focus();
  await page.keyboard.type('02');

  await page.getByRole('button', { name: 'Create task' }).click();

  await expect(page.getByLabel('Due date (optional)')).toBeFocused();
  await expect(page.getByText('Enter a full date, or clear it.')).toBeVisible();
});

test('the way back asks about what was typed, and leaves when told to', async ({ page }) => {
  await openOwnTasks(page);
  const list = page.url();
  await page.getByRole('link', { name: 'New task' }).click();
  await page.getByLabel('Title').fill('Fix the login');

  await page.goBack();
  await expect(page.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('Title')).toBeFocused();
  await expect(page.getByLabel('Title')).toHaveValue('Fix the login');

  await page.goBack();
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page).toHaveURL(list);
  await expect(page.getByRole('link', { name: 'New task' })).toBeFocused();
});

test('the way back during a slow save leads back once the task is saved', async ({ page }) => {
  const title = `Fix the login ${randomUUID()}`;
  const answer = Promise.withResolvers<void>();
  await openOwnTasks(page);
  const list = page.url();
  await page.route('**/api/v1/workspaces/*/tasks', async (route) => {
    if (route.request().method() === 'POST') {
      await answer.promise;
    }
    await route.continue();
  });
  await page.getByRole('link', { name: 'New task' }).click();
  await page.getByLabel('Title').fill(title);
  await page.keyboard.press('Enter');

  await page.goBack();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  answer.resolve();

  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page).toHaveURL(list);
  await expect(page.getByRole('region', { name: 'New task' })).toBeHidden();
  await page.goForward();
  await expect(page.getByLabel('Title')).toHaveValue('');
});

test('closing the tab asks only when something is typed', async ({ page }) => {
  const asked: string[] = [];
  page.on('dialog', (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  await openOwnTasks(page);
  await page.getByRole('link', { name: 'New task' }).click();
  await page.getByLabel('Title').press('a');
  await page.getByLabel('Title').press('Backspace');
  await page.reload();
  expect(asked).toEqual([]);

  await page.getByLabel('Title').press('a');
  await page.reload();
  expect(asked).toEqual(['beforeunload']);
});

for (const theme of ['light', 'dark'] as const) {
  test(`changing a task is accessible in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const findings = async () => (await new AxeBuilder({ page }).analyze()).violations;
    await openOwnTasks(page);
    await page.getByRole('link', { name: 'New task' }).hover();
    expect(await findings()).toEqual([]);
    await page.getByRole('link', { name: 'New task' }).click();
    await page.getByRole('button', { name: 'Create task' }).click();
    await expect(page.getByText('Enter a title.')).toBeVisible();
    expect(await findings()).toEqual([]);

    await page.getByLabel('Title').fill('Fix the login');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(await findings()).toEqual([]);
    await page.getByRole('button', { name: 'Keep editing' }).click();

    await page.getByRole('button', { name: 'Create task' }).click();
    await panel(page).getByRole('button', { name: 'Cancel task' }).hover();
    expect(await findings()).toEqual([]);
    await press(page, 'Cancel task');
    await expect(page.getByLabel('Why is it cancelled?')).toBeVisible();
    expect(await findings()).toEqual([]);
    await press(page, 'Keep task');
    expect(await findings()).toEqual([]);
  });
}

test('the form and the open task fit the narrowest screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await openOwnTasks(page);
  await createTask(page, `Fix the login ${randomUUID()}`);
  await press(page, 'Start');
  await expect(panel(page).getByRole('button', { name: 'Block' })).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(320);

  await press(page, 'Edit');
  await expect(page.getByLabel('Title')).toBeFocused();
  expect(await width()).toBeLessThanOrEqual(320);
});

test('an owner deletes a task, and the list goes on without it', async ({ page }) => {
  const title = `Remove the test task ${randomUUID()}`;
  await openOwnTasks(page);
  await createTask(page, title);

  await press(page, 'Delete');
  const question = page.getByRole('alertdialog', { name: 'Delete this task?' });
  await expect(question).toContainText(`“${title}” can’t be brought back.`);
  await question.getByRole('button', { name: 'Delete task' }).click();

  await expect(panel(page)).toBeHidden();
  await expect(page.getByRole('status')).toHaveText(`“${title}” is deleted.`);
  await expect(page.getByRole('link', { name: title })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
  await expect(page.getByRole('link', { name: title })).toBeHidden();
});
