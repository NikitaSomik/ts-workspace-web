import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { onTestFinished } from 'vitest';
import { App } from '../app';
import { createApp } from '../create-app';

/** The application as one tab has it, not drawn. */
export function openTab(address: string) {
  const app = createApp({ history: createMemoryHistory({ initialEntries: [address] }) });
  onTestFinished(app.stop);
  return { ...app, address: () => app.router.history.location.href };
}

export function open(address: string) {
  const tab = openTab(address);
  render(<App queryClient={tab.queryClient} router={tab.router} />);
  return { ...tab, user: userEvent.setup() };
}

export const signInPage = () => screen.findByRole('heading', { name: 'Sign in' });
export const homePage = () => screen.findByRole('heading', { name: 'Workspaces' });

export async function signIn(user: UserEvent) {
  await user.type(await screen.findByLabelText('Email'), 'marta@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');
}
