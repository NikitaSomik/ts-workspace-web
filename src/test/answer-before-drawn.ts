import type { QueryClient } from '@tanstack/react-query';
import { act } from '@testing-library/react';
import { expect, vi } from 'vitest';

/** Presses what sends a change, on a page too busy to draw anything new until it is answered. */
export const pressAndAnswerBeforeDrawn = (queryClient: QueryClient, button: HTMLElement) =>
  act(async () => {
    // A press of `userEvent` waits for the page to be drawn.
    button.click();
    await vi.waitFor(() => {
      expect(queryClient.isMutating()).toBe(0);
    });
  });
