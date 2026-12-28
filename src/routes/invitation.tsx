import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { findInvitation, findSignedInUser } from '../invitations/invitation-answer';
import { InvitationPage } from '../invitations/invitation-page';
import { invitationSecret } from '../invitations/invitation-secret';
import { Loading } from '../ui/loading';
import { focusPageTitle } from '../ui/page-title';

export const Route = createFileRoute('/invitation')({
  beforeLoad: ({ location }) => {
    if (location.hash !== '') {
      invitationSecret.keep(location.hash);
      // The secret leaves the address before anything is drawn or asked for.
      throw redirect({ to: '/invitation', replace: true });
    }
  },
  loader: {
    handler: async ({ context: { queryClient } }) => {
      const secret = invitationSecret.read();
      if (secret === undefined) {
        return undefined;
      }
      const [invitation, user] = await Promise.all([
        findInvitation(secret),
        findSignedInUser(queryClient),
      ]);
      if (invitation === undefined) {
        invitationSecret.forget(secret);
        return undefined;
      }
      return { secret, invitation, user };
    },
    // Someone who comes back signed in is not shown the page of before.
    staleReloadMode: 'blocking',
  },
  staleTime: 0,
  pendingComponent: Loading,
  component: Invitation,
});

function Invitation() {
  const opened = Route.useLoaderData();
  const { sessionChannel, queryClient } = Route.useRouteContext();
  const router = useRouter();

  return (
    <InvitationPage
      key={opened?.secret}
      opened={opened}
      onJoined={(workspaceId) =>
        router.navigate({
          to: '/workspaces/$workspaceId/tasks',
          params: { workspaceId },
          replace: true,
        })
      }
      onSignedOut={async () => {
        sessionChannel.announce('signed-out');
        queryClient.clear();
        await router.invalidate();
        // What was pressed is gone, and the heading may be the same one.
        focusPageTitle();
      }}
      onOutdated={() => router.invalidate()}
    />
  );
}
