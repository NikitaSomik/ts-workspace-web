import { createFileRoute, Outlet, useChildMatches, useNavigate } from '@tanstack/react-router';
import { parseTaskListSearch } from '../tasks/filter';
import { TasksPage } from '../tasks/tasks-page';
import styles from './_signed-in.workspaces.$workspaceId.tasks.module.css';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks')({
  validateSearch: parseTaskListSearch,
  component: Tasks,
});

function Tasks() {
  const { workspaceId } = Route.useParams();
  const isPanelOpen = useChildMatches({ select: (matches) => matches.length > 0 });
  const search = Route.useSearch();
  const navigate = useNavigate();

  return (
    <div className={isPanelOpen ? styles['withPanel'] : undefined}>
      <div className={styles['list']}>
        <TasksPage
          key={workspaceId}
          workspaceId={workspaceId}
          search={search}
          onSearch={(changed) => {
            void navigate({ to: '.', search: changed, resetScroll: false });
          }}
        />
      </div>
      <Outlet />
    </div>
  );
}
