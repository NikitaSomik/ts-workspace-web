import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { DeletionNoticeProvider, useDeletionNotice } from '../tasks/deletion-notice';
import { parseTaskListSearch } from '../tasks/filter';
import { TasksPage } from '../tasks/tasks-page';
import { PageWithPanel } from '../ui/page-with-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks')({
  validateSearch: parseTaskListSearch,
  component: Tasks,
});

function Tasks() {
  const { workspaceId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { deletedTitle, tellDeleted } = useDeletionNotice();

  return (
    <DeletionNoticeProvider value={tellDeleted}>
      <PageWithPanel>
        <TasksPage
          key={workspaceId}
          workspaceId={workspaceId}
          search={search}
          deletedTitle={deletedTitle}
          onSearch={(changed) => {
            void navigate({ to: '.', search: changed, resetScroll: false });
          }}
        />
      </PageWithPanel>
    </DeletionNoticeProvider>
  );
}
