import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { components } from '../api/generated/monolith';
import { invitationLinkHandlers, type InvitationLink } from './played-invitation-links';
import { meetingHandlers, PlayedMeet } from './played-meetings';
import { PlayedTranscript, transcriptHandlers } from './played-transcripts';
import { PlayedWorkspaces, workspaceHandlers } from './played-workspaces';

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

type Invalid = components['responses']['ValidationError']['content']['application/vnd.api+json'];

const refusal = (status: string, detail: string) => ({
  jsonapi: { version: '1.1' },
  errors: [{ status, detail }],
});

const throttled = () =>
  HttpResponse.json(refusal('429', 'Too many requests. Please try again later.'), {
    status: 429,
    headers: { 'Retry-After': '3601' },
  });

const leakedPassword: Invalid = {
  jsonapi: { version: '1.1' },
  errors: [
    {
      status: '422',
      detail: 'This password has been leaked in a data breach, it must not be used.',
      source: { pointer: '/password' },
    },
  ],
};

type Common = 'accepted' | 'throttled' | 'unavailable' | 'unreachable';

/** The answers that every form of a signed-out user can get; undefined when it is accepted. */
function commonRefusal(answer: string) {
  switch (answer) {
    case 'throttled':
      return throttled();
    case 'unavailable':
      return new HttpResponse(null, { status: 503 });
    case 'unreachable':
      return HttpResponse.error();
    default:
      return undefined;
  }
}

const profileOf = (id: string, name: string, email: string): Profile => ({
  jsonapi: { version: '1.1' },
  data: {
    type: 'users',
    id,
    attributes: { name, email, created_at: '2026-12-01T09:00:00+00:00' },
  },
});

const marta = profileOf('7', 'Marta Müller', 'marta@example.com');
export const jonas = profileOf('8', 'Jonas Weiß', 'jonas@example.com');

/** One session of the monolith: what its cookies would allow, and the requests it received. */
class MonolithSession extends PlayedWorkspaces {
  access: 'valid' | 'expired';
  refresh: 'valid' | 'expired' | 'unavailable' | 'unreachable';
  /** Whose session it is. */
  user = marta;
  signIn: 'accepted' | 'wrong-credentials' | 'throttled' | 'unavailable' | 'unreachable' =
    'accepted';
  /** Sign-in is answered once this is settled. */
  signInHeldUntil: Promise<void> = Promise.resolve();
  registration: Common | 'email-taken' | 'leaked-password' = 'accepted';
  resetLink: Common | 'invalid-email' = 'accepted';
  passwordReset: Common | 'link-not-found' | 'leaked-password' = 'accepted';
  /** Registration, the reset link and the new password are answered once this is settled. */
  formsHeldUntil: Promise<void> = Promise.resolve();
  signOut: 'accepted' | 'unavailable' = 'accepted';
  profile: 'served' | 'unavailable' = 'served';
  /** The profile is answered once this is settled. */
  profileHeldUntil: Promise<void> = Promise.resolve();
  /** The links in the letters, by their secret. */
  readonly invitationLinks = new Map<string, InvitationLink>();
  invitationLinksAnswer: 'served' | 'unavailable' = 'served';
  /** What a link leads to is answered once this is settled. */
  invitationLinksHeldUntil: Promise<void> = Promise.resolve();
  /** How many times someone tried to accept. */
  acceptances = 0;
  /** Accepting and declining are answered once this is settled. */
  invitationAnswersHeldUntil: Promise<void> = Promise.resolve();
  /** The places of the inviting workspace, taken by its members or not. */
  places: 'free' | 'taken' = 'free';
  /** The service of meetings, which stands behind the same address and the same session. */
  readonly meet = new PlayedMeet();
  /** The service of transcripts, behind the same address and session too. */
  readonly transcript = new PlayedTranscript();
  readonly received: string[] = [];
  readonly signInBodies: unknown[] = [];
  readonly registrationBodies: unknown[] = [];
  readonly resetLinkBodies: unknown[] = [];
  readonly passwordResetBodies: unknown[] = [];

  constructor(state: 'signed-in' | 'signed-out') {
    super();
    this.access = state === 'signed-in' ? 'valid' : 'expired';
    this.refresh = state === 'signed-in' ? 'valid' : 'expired';
    monolith.use(
      ...workspaceHandlers(this, api, () =>
        this.access === 'expired' ? HttpResponse.json(unauthorized, { status: 401 }) : undefined,
      ),
      ...invitationLinkHandlers(this, api, () =>
        this.access === 'expired' ? HttpResponse.json(unauthorized, { status: 401 }) : undefined,
      ),
      ...meetingHandlers(this, api, () =>
        this.access === 'expired' ? HttpResponse.json(unauthorized, { status: 401 }) : undefined,
      ),
      ...transcriptHandlers(this.transcript, api, () =>
        this.access === 'expired' ? HttpResponse.json(unauthorized, { status: 401 }) : undefined,
      ),
      http.get(api('/profile'), async () => {
        this.received.push('profile');
        const { user } = this;
        await this.profileHeldUntil;
        if (this.access === 'expired') {
          return HttpResponse.json(unauthorized, { status: 401 });
        }
        if (this.profile === 'unavailable') {
          return new HttpResponse('<html>502 Bad Gateway</html>', { status: 502 });
        }
        return HttpResponse.json(user);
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
      http.post(api('/auth/register'), async ({ request }) => {
        this.registrationBodies.push(await request.json());
        await this.formsHeldUntil;
        if (this.registration === 'email-taken') {
          return HttpResponse.json(refusal('409', 'Email is already taken.'), { status: 409 });
        }
        if (this.registration === 'leaked-password') {
          return HttpResponse.json(leakedPassword, { status: 422 });
        }
        return commonRefusal(this.registration) ?? HttpResponse.json(this.user, { status: 201 });
      }),
      http.post(api('/auth/password-reset-links'), async ({ request }) => {
        this.resetLinkBodies.push(await request.json());
        await this.formsHeldUntil;
        if (this.resetLink === 'invalid-email') {
          const invalid: Invalid = {
            jsonapi: { version: '1.1' },
            errors: [
              {
                status: '422',
                detail: 'This value is not a valid email address.',
                source: { pointer: '/email' },
              },
            ],
          };
          return HttpResponse.json(invalid, { status: 422 });
        }
        return commonRefusal(this.resetLink) ?? new HttpResponse(null, { status: 202 });
      }),
      http.post(api('/auth/password-resets'), async ({ request }) => {
        this.passwordResetBodies.push(await request.json());
        await this.formsHeldUntil;
        if (this.passwordReset === 'link-not-found') {
          return HttpResponse.json(
            refusal('404', 'The link has expired, was used or was replaced by a newer one.'),
            { status: 404 },
          );
        }
        if (this.passwordReset === 'leaked-password') {
          return HttpResponse.json(leakedPassword, { status: 422 });
        }
        const refused = commonRefusal(this.passwordReset);
        if (refused === undefined) {
          this.access = 'expired';
          this.refresh = 'expired';
        }
        return refused ?? new HttpResponse(null, { status: 204 });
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
