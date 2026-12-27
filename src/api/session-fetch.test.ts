import { http, HttpResponse } from 'msw';
import { expect, test } from 'vitest';
import { monolith, playMonolith } from '../test/monolith';
import { createSessionFetch, SessionRefreshError } from './session-fetch';

const get = (path: string) => new Request(`http://localhost/api/v1${path}`);
const post = (path: string, body: unknown) =>
  new Request(`http://localhost/api/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('an answer of a valid session is passed on without a refresh', async () => {
  const session = playMonolith('signed-in');

  const response = await createSessionFetch()(get('/profile'));

  expect(response.status).toBe(200);
  expect(session.received).toEqual(['profile']);
});

test('an expired session is refreshed and the request repeated', async () => {
  const session = playMonolith('signed-in');
  session.access = 'expired';

  const response = await createSessionFetch()(get('/profile'));

  expect(response.status).toBe(200);
  expect(session.received).toEqual(['profile', 'refresh', 'profile']);
});

test('the repeated request carries the same body', async () => {
  const session = playMonolith('signed-in');
  session.access = 'expired';
  const bodies: unknown[] = [];
  monolith.use(
    http.post('http://localhost/api/v1/workspaces', async ({ request }) => {
      bodies.push(await request.json());
      return new HttpResponse(null, { status: session.access === 'valid' ? 201 : 401 });
    }),
  );

  const response = await createSessionFetch()(post('/workspaces', { name: 'Ærøskøbing' }));

  expect(response.status).toBe(201);
  expect(bodies).toEqual([{ name: 'Ærøskøbing' }, { name: 'Ærøskøbing' }]);
});

test('requests that fail together wait for one refresh', async () => {
  const session = playMonolith('signed-in');
  session.access = 'expired';
  const sessionFetch = createSessionFetch();

  const responses = await Promise.all([
    sessionFetch(get('/profile')),
    sessionFetch(get('/profile')),
    sessionFetch(get('/profile')),
  ]);

  expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
  expect(session.received.filter((request) => request === 'refresh')).toHaveLength(1);
});

test('a session that expires again is refreshed again', async () => {
  const session = playMonolith('signed-in');
  const sessionFetch = createSessionFetch();
  session.access = 'expired';
  await sessionFetch(get('/profile'));
  session.access = 'expired';

  const response = await sessionFetch(get('/profile'));

  expect(response.status).toBe(200);
});

test('a refused refresh passes the 401 on and does not repeat the request', async () => {
  const session = playMonolith('signed-out');

  const response = await createSessionFetch()(get('/profile'));

  expect(response.status).toBe(401);
  expect(session.received).toEqual(['profile', 'refresh']);
});

test('a request refused again after the refresh is not repeated a second time', async () => {
  const session = playMonolith('signed-in');
  let requests = 0;
  monolith.use(
    http.get('http://localhost/api/v1/workspaces', () => {
      requests += 1;
      return new HttpResponse(null, { status: 401 });
    }),
  );

  const response = await createSessionFetch()(get('/workspaces'));

  expect(response.status).toBe(401);
  expect(requests).toBe(2);
  expect(session.received).toEqual(['refresh']);
});

test.each(['unavailable', 'unreachable'] as const)(
  'a refresh that is %s is an error, not the end of the session',
  async (refresh) => {
    const session = playMonolith('signed-in');
    session.access = 'expired';
    session.refresh = refresh;

    await expect(createSessionFetch()(get('/profile'))).rejects.toBeInstanceOf(SessionRefreshError);
  },
);

test('a refused sign-in is not followed by a refresh', async () => {
  const session = playMonolith('signed-in');
  session.signIn = 'wrong-credentials';

  const response = await createSessionFetch()(post('/auth/login', {}));

  expect(response.status).toBe(401);
  expect(session.received).toEqual(['login']);
});
