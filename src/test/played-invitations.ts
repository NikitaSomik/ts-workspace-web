import { http, HttpResponse, type HttpHandler, type PathParams } from 'msw';
import type { components, operations } from '../api/generated/monolith';
import { managesWorkspace, MARTA, refusal, unavailable } from './played-answers';

type Schemas = components['schemas'];
export type InvitationResource = Schemas['InvitationResource'];
type Refusals = operations['post_api_workspace_invitation_invite']['responses'];
type Forbidden = Refusals[403]['content']['application/vnd.api+json'];
type Conflict = Refusals[409]['content']['application/vnd.api+json'];
type TooMany = Refusals[429]['content']['application/vnd.api+json'];

export type SendingRefusal =
  'full' | 'emails-exhausted' | 'unanswered' | 'already-member' | 'already-invited';

const jsonapi = { version: '1.1' };
const DEFAULT_PAGE_SIZE = 20;

let lastInvitation = 0;

/** Expired invitations whose email was invited again: listed, but never sent again. */
const replaced = new Set<string>();

type InvitationFacts = {
  email: string;
  workspaceId: string;
  role?: Schemas['WorkspaceRole'];
  status?: Schemas['InvitationStatus'];
  inviterName?: string | undefined;
};

export function invitationOf({
  email,
  workspaceId,
  role = 'member',
  status = 'waiting',
  ...facts
}: InvitationFacts): InvitationResource {
  lastInvitation += 1;
  const inviterName = 'inviterName' in facts ? facts.inviterName : 'Marta Müller';
  return {
    type: 'workspace_invitations',
    id: `02b3c82c-315a-7a11-9f00-${String(lastInvitation).padStart(12, '0')}`,
    attributes: {
      email: email.toLowerCase(),
      role,
      status,
      created_at: '2026-12-28T09:00:00+00:00',
      expires_at: '2027-01-04T09:00:00+00:00',
      ...(inviterName !== undefined && { inviter_name: inviterName }),
    },
    relationships: {
      inviter: { data: { type: 'users', id: MARTA } },
      workspace: { data: { type: 'workspaces', id: workspaceId } },
    },
  };
}

function refusedSending(reason: SendingRefusal): Response {
  switch (reason) {
    case 'full': {
      const body: Forbidden = {
        jsonapi,
        errors: [
          {
            status: '403',
            code: 'plan_limit_exceeded',
            title: 'No places left',
            detail: 'All places of the Free plan are taken.',
            meta: { plan: 'free', limit: 3, used: 3, members: 2, invitations: 1 },
          },
        ],
      };
      return HttpResponse.json(body, { status: 403 });
    }
    case 'emails-exhausted':
      return tooMany('invitation_emails_exhausted', 604_800);
    case 'unanswered':
      return tooMany('unanswered_invitations', 7200);
    case 'already-member':
      return conflict('already_member');
    case 'already-invited':
      return conflict('already_invited');
  }
}

function tooMany(code: TooMany['errors'][number]['code'], seconds: number) {
  const body: TooMany = {
    jsonapi,
    errors: [{ status: '429', code, title: 'Too many', detail: 'Too many.' }],
  };
  return HttpResponse.json(body, { status: 429, headers: { 'Retry-After': String(seconds) } });
}

function conflict(code: Conflict['errors'][number]['code']) {
  const body: Conflict = {
    jsonapi,
    errors: [{ status: '409', code, title: 'Already', detail: 'Already.' }],
  };
  return HttpResponse.json(body, { status: 409 });
}

/** What the monolith keeps about invitations. */
type Played = {
  workspaces: Schemas['WorkspaceResource'][];
  invitations: InvitationResource[];
  invitationsAnswer: 'served' | 'unavailable';
  invitationsHeldUntil: Promise<void>;
  sendingRefusal: SendingRefusal | undefined;
};

export function invitationHandlers(
  played: Played,
  api: (path: string) => string,
  /** Refuses a read, as to someone signed out. */
  refusedRead: () => Response | undefined,
  /** Notes a change, and refuses it as any other. */
  refuse: (request: Request) => Promise<Response | undefined>,
): HttpHandler[] {
  const refusedToOutsiders = (workspaceId: unknown) => {
    if (!played.workspaces.some(({ id }) => id === workspaceId)) {
      return refusal(404);
    }
    return managesWorkspace(played, workspaceId) ? undefined : refusal(403);
  };
  const find = (id: unknown) => played.invitations.find((invitation) => invitation.id === id);

  return [
    http.get(api('/workspaces/:id/invitations'), async ({ params, request }) => {
      await played.invitationsHeldUntil;
      const answer = refusedRead() ?? refusedToOutsiders(params['id']);
      if (played.invitationsAnswer === 'unavailable') {
        return unavailable();
      }
      if (answer !== undefined) {
        return answer;
      }
      const query = new URL(request.url).searchParams;
      const number = Number(query.get('page[number]') ?? 1);
      const size = Number(query.get('page[size]') ?? DEFAULT_PAGE_SIZE);
      const found = played.invitations.filter(
        ({ attributes, relationships }) =>
          relationships.workspace.data.id === params['id'] &&
          attributes.status !== 'accepted' &&
          attributes.status !== 'cancelled',
      );
      const self = `/api/v1/workspaces/${String(params['id'])}/invitations`;
      const last = Math.max(1, Math.ceil(found.length / size));
      const body: Schemas['InvitationCollectionResponseSchema'] = {
        jsonapi,
        links: { first: self, last: self, prev: null, next: null },
        data: found.slice((number - 1) * size, number * size),
        meta: { page: { current: number, size, total: found.length, last } },
      };
      return HttpResponse.json(body);
    }),
    http.post<PathParams, Schemas['InviteDTO']>(
      api('/workspaces/:id/invitations'),
      async ({ params, request }) => {
        const answer = (await refuse(request)) ?? refusedToOutsiders(params['id']);
        if (answer !== undefined) {
          return answer;
        }
        if (played.sendingRefusal !== undefined) {
          return refusedSending(played.sendingRefusal);
        }
        const { email, role } = await request.json();
        const data = invitationOf({ email, role, workspaceId: String(params['id']) });
        for (const { id, attributes, relationships } of played.invitations) {
          if (
            relationships.workspace.data.id === params['id'] &&
            attributes.email === data.attributes.email &&
            attributes.status === 'expired'
          ) {
            replaced.add(id);
          }
        }
        played.invitations = [data, ...played.invitations];
        const body: Schemas['InvitationResponseSchema'] = { jsonapi, data };
        return HttpResponse.json(body, { status: 201 });
      },
    ),
    http.post(
      api('/workspaces/:id/invitations/:invitationId/send-again'),
      async ({ params, request }) => {
        const answer = (await refuse(request)) ?? refusedToOutsiders(params['id']);
        if (answer !== undefined) {
          return answer;
        }
        if (played.sendingRefusal !== undefined) {
          return refusedSending(played.sendingRefusal);
        }
        const invitation = find(params['invitationId']);
        const status = invitation?.attributes.status;
        if (
          invitation === undefined ||
          replaced.has(invitation.id) ||
          (status !== 'waiting' && status !== 'expired')
        ) {
          return refusal(404);
        }
        const data: InvitationResource = {
          ...invitation,
          attributes: {
            ...invitation.attributes,
            status: 'waiting',
            expires_at: '2027-01-06T09:00:00+00:00',
          },
        };
        played.invitations = played.invitations.map((kept) => (kept === invitation ? data : kept));
        const body: Schemas['InvitationResponseSchema'] = { jsonapi, data };
        return HttpResponse.json(body);
      },
    ),
    http.delete(api('/workspaces/:id/invitations/:invitationId'), async ({ params, request }) => {
      const answer = (await refuse(request)) ?? refusedToOutsiders(params['id']);
      if (answer !== undefined) {
        return answer;
      }
      const invitation = find(params['invitationId']);
      if (invitation?.attributes.status !== 'waiting') {
        return refusal(404);
      }
      played.invitations = played.invitations.filter((kept) => kept !== invitation);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
