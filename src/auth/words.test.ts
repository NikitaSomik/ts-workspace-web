import { expect, test } from 'vitest';
import { tooManyAttempts, whyNotNewPassword } from './words';

test.each([
  [undefined, 'later'],
  [1, 'in a minute'],
  [12, 'in 12 minutes'],
  [61, 'in about an hour'],
])('after %s minutes the user may try %s', (minutes, when) => {
  expect(tooManyAttempts(minutes)).toBe(`Too many attempts. Try again ${when}.`);
});

test('a password is counted in characters, as the server counts it', () => {
  expect(whyNotNewPassword('🔑🔑🔑🔑')).toBe('Use at least 8 characters.');
  expect(whyNotNewPassword('🔑🔑🔑🔑🔑🔑🔑🔑')).toBeUndefined();
});
