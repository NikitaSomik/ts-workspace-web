import { createFileRoute, Outlet, useParams } from '@tanstack/react-router';
import { parseTaskListSearch } from '../tasks/filter';
import { TasksPage } from '../tasks/tasks-page';
import styles from './_signed-in.workspaces.$workspaceId.tasks.module.css';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks')({
  validateSearch: parseTaskListSearch,
  component: Tasks,
});

function Tasks() {
  const { workspaceId } = Route.useParams();
  const { taskId } = useParams({ strict: false });
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const isTaskOpen = taskId !== undefined;

  return (
    <div className={isTaskOpen ? styles['withTask'] : undefined}>
      <div className={styles['list']}>
        <TasksPage
          key={workspaceId}
          workspaceId={workspaceId}
          search={search}
          onSearch={(changed) => {
            void navigate({ to: Route.fullPath, search: changed, resetScroll: false });
          }}
        />
      </div>
      <Outlet />
    </div>
  );
}
