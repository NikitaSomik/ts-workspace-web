import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { components } from '../api/generated/monolith';

type Profile = components['schemas']['UserResponseSchema'];
type Unauthorized =
  components['responses']['UnauthorizedError']['content']['application/vnd.api+json'];

/** The monolith as MSW plays it. Each test says what it answers; anything else fails the test. */
export const monolith = setupServer();

const api = (path: string) => `http://localhost/api/v1${path}`;

const unauthorized: Unauthorized = {
  jsonapi: { version: '1.1' },
  errors: [{ status: '401', detail: 'Unauthorized.' }],
};

const marta: Profile = {
  jsonapi: { version: '1.1' },
  data: {
    type: 'users',
    id: '7',
    attributes: {
      name: 'Marta Müller',
      email: 'marta@example.com',
      created_at: '2026-12-01T09:00:00+00:00',
    },
  },
};

/** One session of the monolith: what its cookies would allow, and the requests it received. */
class MonolithSession {
  access: 'valid' | 'expired';
  refresh: 'valid' | 'expired' | 'unavailable' | 'unreachable';
  signIn: 'accepted' | 'wrong-credentials' | 'throttled' | 'unavailable' | 'unreachable' =
    'accepted';
  /** Sign-in is answered once this is settled. */
  signInHeldUntil: Promise<void> = Promise.resolve();
  signOut: 'accepted' | 'unavailable' = 'accepted';
  profile: 'served' | 'unavailable' = 'served';
  /** The profile is answered once this is settled. */
  profileHeldUntil: Promise<void> = Promise.resolve();
  readonly received: string[] = [];
  readonly signInBodies: unknown[] = [];

  constructor(state: 'signed-in' | 'signed-out') {
    this.access = state === 'signed-in' ? 'valid' : 'expired';
    this.refresh = state === 'signed-in' ? 'valid' : 'expired';
    monolith.use(
      http.get(api('/profile'), async () => {
        this.received.push('profile');
        await this.profileHeldUntil;
        if (this.access === 'expired') {
          return HttpResponse.json(unauthorized, { status: 401 });
        }
        if (this.profile === 'unavailable') {
          return new HttpResponse('<html>502 Bad Gateway</html>', { status: 502 });
        }
        return HttpResponse.json(marta);
      }),
      http.post(api('/auth/refresh'), () => {
        this.received.push('refresh');
        switch (this.refresh) {
          case 'valid':
            this.access = 'valid';
            return new HttpResponse(null, { status: 204 });
          case 'expired':
            return HttpResponse.json(unauthorized, { status: 401 });
          case 'unavailable':
            return new HttpResponse(null, { status: 503 });
          case 'unreachable':
            return HttpResponse.error();
        }
      }),
      http.post(api('/auth/login'), async ({ request }) => {
        this.received.push('login');
        this.signInBodies.push(await request.json());
        await this.signInHeldUntil;
        switch (this.signIn) {
          case 'accepted':
            this.access = 'valid';
            this.refresh = 'valid';
            return new HttpResponse(null, { status: 204 });
          case 'wrong-credentials':
            return HttpResponse.json(unauthorized, { status: 401 });
          case 'throttled':
            return HttpResponse.json(
              {
                jsonapi: { version: '1.1' },
                errors: [
                  {
                    status: '429',
                    detail: 'Too many failed login attempts, please try again in 1 minute.',
                  },
                ],
              },
              { status: 429 },
            );
          case 'unavailable':
            return new HttpResponse(null, { status: 503 });
          case 'unreachable':
            return HttpResponse.error();
        }
      }),
      http.post(api('/auth/logout'), () => {
        this.received.push('logout');
        if (this.signOut === 'unavailable') {
          return new HttpResponse(null, { status: 503 });
        }
        this.access = 'expired';
        this.refresh = 'expired';
        return new HttpResponse(null, { status: 204 });
      }),
    );
  }
}

export function playMonolith(state: 'signed-in' | 'signed-out'): MonolithSession {
  return new MonolithSession(state);
}
