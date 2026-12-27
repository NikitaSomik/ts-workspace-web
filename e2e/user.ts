import type { APIRequestContext } from '@playwright/test';

export const marta = {
  name: 'Marta Müller',
  email: 'e2e-marta@example.com',
  password: 'plum-anchor-violet-74',
};

/** Someone with a workspace of their own, which Marta is not in. */
export const jonas = {
  name: 'Jonas Weiß',
  email: 'e2e-jonas@example.com',
  password: 'copper-meadow-signal-31',
};

export function signInToApi(
  request: APIRequestContext,
  { email, password }: { email: string; password: string },
) {
  return request.post('/api/v1/auth/login', { data: { email, password } });
}
