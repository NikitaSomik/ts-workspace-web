import { createFileRoute } from '@tanstack/react-router';
import { NewTaskPanel } from '../tasks/new-task-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks/new')({
  component: NewTask,
});

function NewTask() {
  const { workspaceId } = Route.useParams();
  return <NewTaskPanel key={workspaceId} workspaceId={workspaceId} />;
}
