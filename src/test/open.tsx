import { type AnyRoute, createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeAll, onTestFinished } from 'vitest';
import { App } from '../app';
import { createApp } from '../create-app';

// Each page is a chunk of its own. The first test of a file would spend its wait for the screen on
// loading them.
beforeAll(async () => {
  const { router, stop } = createApp({ history: createMemoryHistory() });
  const routes: Record<string, AnyRoute> = { ...router.routesById };
  await Promise.all(
    Object.values(routes).map(async (route) => {
      await router.loadRouteChunk(route);
    }),
  );
  stop();
});

/** The application as one tab has it, not drawn. */
export function openTab(address: string) {
  const app = createApp({ history: createMemoryHistory({ initialEntries: [address] }) });
  onTestFinished(app.stop);
  return { ...app, address: () => app.router.history.location.href };
}

type Around = (app: ReactNode) => ReactNode;

export function open(address: string, around: Around = (app) => app) {
  const tab = openTab(address);
  render(around(<App queryClient={tab.queryClient} router={tab.router} />));
  return { ...tab, user: userEvent.setup() };
}

export const signInPage = () => screen.findByRole('heading', { name: 'Sign in' });
export const homePage = () => screen.findByRole('heading', { name: 'Workspaces' });

export async function signIn(user: UserEvent) {
  await user.type(await screen.findByLabelText('Email'), 'marta@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');
}
