import { useLocation } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The email that the page before knows of, for a form of sign-in or registration. */
    email?: string;
  }
}

/** It comes with the history's entry: an address would put it into logs. */
export const useKnownEmail = (): string =>
  useLocation({ select: ({ state }) => state.email ?? '' });
