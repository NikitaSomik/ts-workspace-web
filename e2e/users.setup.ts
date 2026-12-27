import { expect, test } from '@playwright/test';
import { marta } from './user';

// The monolith counts every registration against ten an hour for an address, a refused one
// too, so the user is registered only when they do not exist yet.
test('the user exists', async ({ request }) => {
  const signIn = await request.post('/api/v1/auth/login', {
    data: { email: marta.email, password: marta.password },
  });
  if (signIn.status() === 204) {
    return;
  }

  const registration = await request.post('/api/v1/auth/register', { data: marta });
  expect(registration.status(), await registration.text()).toBe(201);
});
