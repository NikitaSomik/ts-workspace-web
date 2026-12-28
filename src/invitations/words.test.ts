import { expect, test } from 'vitest';
import { whyNotSent } from './words';

test('a full plan is explained without the numbers the monolith left out', () => {
  expect(whyNotSent({ kind: 'full', places: undefined })).toBe(
    'All places of your plan are taken. Cancel an invitation or remove a member to free a place.',
  );
});
