import { createFileRoute } from '@tanstack/react-router';
import { StartMeetingPanel } from '../meetings/start-meeting-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/meetings/new')({
  component: StartMeeting,
});

function StartMeeting() {
  const { workspaceId } = Route.useParams();
  return <StartMeetingPanel key={workspaceId} workspaceId={workspaceId} />;
}
