import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { profileQuery } from '../auth/profile';
import { MeetingsPage } from '../meetings/meetings-page';
import { PageWithPanel } from '../ui/page-with-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/meetings')({
  component: Meetings,
});

function Meetings() {
  const { workspaceId } = Route.useParams();
  const { data: user } = useSuspenseQuery(profileQuery);
  return (
    <PageWithPanel>
      <MeetingsPage key={workspaceId} workspaceId={workspaceId} userId={user.id} />
    </PageWithPanel>
  );
}
