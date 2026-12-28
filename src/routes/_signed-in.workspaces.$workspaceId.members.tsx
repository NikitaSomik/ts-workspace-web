import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { profileQuery } from '../auth/profile';
import { PageWithPanel } from '../ui/page-with-panel';
import { MembersPage } from '../workspaces/members-page';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/members')({
  component: Members,
});

function Members() {
  const { workspaceId } = Route.useParams();
  const { data: user } = useSuspenseQuery(profileQuery);
  return (
    <PageWithPanel>
      <MembersPage key={workspaceId} workspaceId={workspaceId} userId={user.id} />
    </PageWithPanel>
  );
}
