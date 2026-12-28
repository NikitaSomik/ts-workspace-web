import { infiniteQueryOptions, type QueryClient } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';
import type { components } from '../api/generated/monolith';
import { itemsOf } from '../api/pages';
import type { Role } from '../workspaces/members';
import { askForWorkspacesAgain, stopOfferingToManage } from '../workspaces/workspaces';

export type Invitation = {
  id: string;
  email: string;
  role: Role;
  status: components['schemas']['InvitationStatus'];
  expiresAt: Date;
  /** Missing when the account is gone. */
  inviterName: string | undefined;
};

const PAGE_SIZE = 20;

/** The invitations that wait, were declined or have expired; an accepted one is a member. */
export const invitationsQuery = (workspaceId: string) =>
  infiniteQueryOptions({
    queryKey: ['workspaces', workspaceId, 'invitations'],
    queryFn: async ({ client, pageParam, signal }) => {
      const answer = await monolith.GET('/api/v1/workspaces/{id}/invitations', {
        params: {
          path: { id: workspaceId },
          query: { page: { number: pageParam, size: PAGE_SIZE } },
        },
        signal,
      });
      if (answer.response.status === 403) {
        stopOfferingToManage(client, workspaceId);
      }
      if (answer.response.status === 403 || answer.response.status === 404) {
        askForWorkspacesAgain(client);
      }
      const { data, meta } = documentOf(answer);
      return { invitations: data.map(invitationFrom), page: meta.page };
    },
    initialPageParam: 1,
    getNextPageParam: ({ page: { current, last } }) => (current < last ? current + 1 : undefined),
    select: ({ pages }) => ({
      invitations: itemsOf(pages.map(({ invitations }) => invitations)),
      total: pages.at(-1)?.page.total ?? 0,
    }),
  });

/** Takes a cancelled invitation off the list, whether or not the list is answered again. */
export function forgetInvitation(queryClient: QueryClient, workspaceId: string, id: string) {
  queryClient.setQueryData(
    invitationsQuery(workspaceId).queryKey,
    (kept) => kept && { ...kept, pages: kept.pages.map((page) => without(page, id)) },
  );
}

type InvitationPage = { invitations: Invitation[]; page: { total: number } };

const without = <Page extends InvitationPage>(page: Page, id: string): Page => ({
  ...page,
  invitations: page.invitations.filter((invitation) => invitation.id !== id),
  page: { ...page.page, total: page.page.total - 1 },
});

function invitationFrom({
  id,
  attributes,
}: components['schemas']['InvitationResource']): Invitation {
  return {
    id,
    email: attributes.email,
    role: attributes.role,
    status: attributes.status,
    expiresAt: new Date(attributes.expires_at),
    inviterName: attributes.inviter_name,
  };
}
