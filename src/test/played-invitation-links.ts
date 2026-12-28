import { http, HttpResponse, type HttpHandler, type PathParams } from 'msw';
import type { components, operations } from '../api/generated/monolith';
import { refusal, unavailable } from './played-answers';
import type { InvitationResource } from './played-invitations';

type Schemas = components['schemas'];
type WorkspaceResource = Schemas['WorkspaceResource'];
type Forbidden =
  operations['post_api_invitation_accept']['responses'][403]['content']['application/vnd.api+json'];

export type InvitationLink = { invitation: InvitationResource; workspace: WorkspaceResource };

/** What the monolith keeps about the links, and who is signed in. */
type Played = {
  user: Schemas['UserResponseSchema'];
  workspaces: WorkspaceResource[];
  readonly invitationLinks: Map<string, InvitationLink>;
  invitationLinksAnswer: 'served' | 'unavailable';
  invitationLinksHeldUntil: Promise<void>;
  acceptances: number;
  invitationAnswersHeldUntil: Promise<void>;
  places: 'free' | 'taken';
};

const jsonapi = { version: '1.1' };

function forbidden(code: Forbidden['errors'][number]['code']) {
  const body: Forbidden = {
    jsonapi,
    errors: [{ status: '403', code, title: 'Refused', detail: 'Refused.' }],
  };
  return HttpResponse.json(body, { status: 403 });
}

export function invitationLinkHandlers(
  played: Played,
  api: (path: string) => string,
  refusedToSignedOut: () => Response | undefined,
): HttpHandler[] {
  const post = (
    path: string,
    answer: (link: InvitationLink | undefined, token: string) => Response | Promise<Response>,
  ) =>
    http.post<PathParams, Schemas['InvitationTokenDTO']>(api(path), async ({ request }) => {
      if (played.invitationLinksAnswer === 'unavailable') {
        return unavailable();
      }
      const { token } = await request.json();
      return answer(played.invitationLinks.get(token), token);
    });

  return [
    post('/invitations/view', async (link) => {
      await played.invitationLinksHeldUntil;
      if (link === undefined) {
        return refusal(404);
      }
      const { email, role, expires_at, inviter_name } = link.invitation.attributes;
      const body: Schemas['InvitationByLinkResponseSchema'] = {
        jsonapi,
        data: {
          type: 'workspace_invitations',
          id: link.invitation.id,
          attributes: {
            workspace_name: link.workspace.attributes.name,
            role,
            email,
            expires_at,
            ...(inviter_name !== undefined && { inviter_name }),
          },
        },
      };
      return HttpResponse.json(body);
    }),
    post('/invitations/accept', async (link, token) => {
      played.acceptances += 1;
      await played.invitationAnswersHeldUntil;
      const signedOut = refusedToSignedOut();
      if (signedOut !== undefined) {
        return signedOut;
      }
      if (link === undefined) {
        return refusal(404);
      }
      if (link.invitation.attributes.email !== played.user.data.attributes.email) {
        return forbidden('invitation_for_another_email');
      }
      if (played.places === 'taken') {
        return forbidden('plan_limit_exceeded');
      }
      played.invitationLinks.delete(token);
      played.workspaces = [...played.workspaces, link.workspace];
      const body: Schemas['WorkspaceResponseSchema'] = { jsonapi, data: link.workspace };
      return HttpResponse.json(body);
    }),
    post('/invitations/decline', async (link, token) => {
      await played.invitationAnswersHeldUntil;
      if (link === undefined) {
        return refusal(404);
      }
      played.invitationLinks.delete(token);
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
