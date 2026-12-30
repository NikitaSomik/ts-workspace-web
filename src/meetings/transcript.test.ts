import { expect, test } from 'vitest';
import { pauseAfter } from './transcript';

test.each([
  { waited: -1, pause: 10 },
  { waited: 0, pause: 10 },
  { waited: 100, pause: 10 },
  { waited: 300, pause: 30 },
  { waited: 600, pause: 60 },
  { waited: 3599, pause: 60 },
])('after $waited s of waiting it is asked again in $pause s', ({ waited, pause }) => {
  expect(pauseAfter(waited * 1000)).toBe(pause * 1000);
});

test('after an hour it is no longer asked', () => {
  expect(pauseAfter(3_600_000)).toBe(false);
});
