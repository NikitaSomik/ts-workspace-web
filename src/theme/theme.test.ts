import { expect, test, vi } from 'vitest';
import { chooseTheme, readTheme } from './theme';

const shown = () => document.documentElement.dataset['theme'];

test('without a choice the theme is the device’s', () => {
  expect(readTheme()).toBe('system');
});

test.each(['light', 'dark'] as const)('a chosen %s theme is shown and kept', (theme) => {
  chooseTheme(theme);

  expect(shown()).toBe(theme);
  expect(readTheme()).toBe(theme);
});

test('choosing the device’s theme forgets the earlier choice', () => {
  chooseTheme('dark');
  chooseTheme('system');

  expect(shown()).toBeUndefined();
  expect(readTheme()).toBe('system');
});

test('a stored value that is no theme is the device’s theme', () => {
  localStorage.setItem('theme', 'purple');

  expect(readTheme()).toBe('system');
});

test('a browser that blocks storage still changes the theme', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError');
  });

  chooseTheme('dark');

  expect(shown()).toBe('dark');
});
