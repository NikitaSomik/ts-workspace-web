import { expect, test } from 'vitest';
import { whenIn } from './words';

test.each([
  [undefined, 'later'],
  [1, 'in a minute'],
  [54, 'in 54 minutes'],
  [55, 'in about an hour'],
  [89, 'in about an hour'],
  [90, 'in about 2 hours'],
  [2820, 'in about 47 hours'],
  [2880, 'in 2 days'],
  [2881, 'in 3 days'],
  [10_080, 'in 7 days'],
])('a wait of %s minutes ends %s', (minutes, when) => {
  expect(whenIn(minutes)).toBe(when);
});
