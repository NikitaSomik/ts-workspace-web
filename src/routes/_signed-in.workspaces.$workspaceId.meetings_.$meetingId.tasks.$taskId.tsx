import { createFileRoute } from '@tanstack/react-router';
import { TaskOfMeetingPanel } from '../meetings/task-of-meeting-panel';

export const Route = createFileRoute(
  '/_signed-in/workspaces/$workspaceId/meetings_/$meetingId/tasks/$taskId',
)({
  component: OpenTaskOfMeeting,
});

function OpenTaskOfMeeting() {
  const { workspaceId, meetingId, taskId } = Route.useParams();
  return (
    <TaskOfMeetingPanel
      key={taskId}
      workspaceId={workspaceId}
      meetingId={meetingId}
      taskId={taskId}
    />
  );
}
