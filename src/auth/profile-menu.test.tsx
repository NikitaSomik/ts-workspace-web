import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { playMonolith } from '../test/monolith';
import { open } from '../test/open';

test('the theme is chosen in the profile menu', async () => {
  playMonolith('signed-in');
  const { user } = open('/');

  await user.click(await screen.findByRole('button', { name: /Marta Müller/ }));
  expect(await screen.findByRole('menuitemradio', { name: 'Same as device' })).toBeChecked();
  await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

  expect(document.documentElement.dataset['theme']).toBe('dark');
});
