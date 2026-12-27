import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { homePage, open, signIn } from '../test/open';

test('a page opened from a link names the tab and takes the focus', async () => {
  playMonolith('signed-out');
  const { user } = open('/sign-in');
  await user.click(await screen.findByRole('link', { name: 'Create an account' }));

  expect(await screen.findByRole('heading', { name: 'Create an account' })).toHaveFocus();
  expect(document.title).toBe('Create an account · Workspace');
});

test('a page that replaces its own content names the tab and takes the focus', async () => {
  playMonolith('signed-out');
  const { user } = open('/forgot-password');
  await user.type(await screen.findByLabelText('Email'), 'marta@example.com{Enter}');

  expect(await screen.findByRole('heading', { name: 'Check your email' })).toHaveFocus();
  expect(document.title).toBe('Check your email · Workspace');
});

test('the page behind the sign-in and a missing page have titles of their own', async () => {
  playMonolith('signed-out');
  const { user, router } = open('/sign-in');
  await signIn(user);
  expect(await homePage()).toHaveFocus();
  expect(document.title).toBe('Workspaces · Workspace');

  router.history.push('/nothing-here');

  expect(await screen.findByRole('heading', { name: 'There’s no page here' })).toHaveFocus();
  expect(document.title).toBe('There’s no page here · Workspace');
});

test('a refused form keeps the focus at its first refused field', async () => {
  playMonolith('signed-out');
  const { user } = open('/register');
  await user.click(await screen.findByRole('button', { name: 'Create account' }));

  expect(screen.getByLabelText('Name')).toHaveFocus();
});
