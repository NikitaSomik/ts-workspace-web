import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { monolith } from './monolith';

// jsdom has no layout: the router scrolls and Base UI's menu observes sizes.
window.scrollTo = () => undefined;

beforeAll(() => {
  monolith.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  cleanup();
  monolith.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset['theme'];
});

afterAll(() => {
  monolith.close();
});
