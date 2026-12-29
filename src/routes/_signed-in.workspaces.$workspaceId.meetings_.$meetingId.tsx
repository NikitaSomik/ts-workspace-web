import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { profileQuery } from '../auth/profile';
import { MeetingPage } from '../meetings/meeting-page';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/meetings_/$meetingId')({
  component: OpenMeeting,
});

function OpenMeeting() {
  const { workspaceId, meetingId } = Route.useParams();
  const { data: user } = useSuspenseQuery(profileQuery);
  return (
    <MeetingPage key={meetingId} workspaceId={workspaceId} meetingId={meetingId} userId={user.id} />
  );
}
