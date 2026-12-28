import { createFileRoute } from '@tanstack/react-router';
import { InvitePanel } from '../invitations/invite-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/members/invite')({
  component: Invite,
});

function Invite() {
  const { workspaceId } = Route.useParams();
  return <InvitePanel key={workspaceId} workspaceId={workspaceId} />;
}
