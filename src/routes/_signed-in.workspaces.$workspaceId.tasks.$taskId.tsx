import { createFileRoute } from '@tanstack/react-router';
import { besideTasks } from '../tasks/beside-tasks';
import { TaskPanel } from '../tasks/task-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks/$taskId')({
  component: OpenTask,
});

function OpenTask() {
  const { workspaceId, taskId } = Route.useParams();
  return (
    <TaskPanel
      key={taskId}
      workspaceId={workspaceId}
      taskId={taskId}
      page={besideTasks(workspaceId)}
    />
  );
}
