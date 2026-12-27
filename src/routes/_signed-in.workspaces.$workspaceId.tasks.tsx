import { createFileRoute, Outlet, useChildMatches, useNavigate } from '@tanstack/react-router';
import { cn } from 'cn';
import { DeletionNoticeProvider, useDeletionNotice } from '../tasks/deletion-notice';
import { parseTaskListSearch } from '../tasks/filter';
import { TasksPage } from '../tasks/tasks-page';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/tasks')({
  validateSearch: parseTaskListSearch,
  component: Tasks,
});

function Tasks() {
  const { workspaceId } = Route.useParams();
  const isPanelOpen = useChildMatches({ select: (matches) => matches.length > 0 });
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { deletedTitle, tellDeleted } = useDeletionNotice();

  return (
    <div className={isPanelOpen ? 'beside:grid beside:grid-cols-[minmax(0,1fr)_380px]' : undefined}>
      {/* A panel covers the screen of a phone. The list keeps its place, and so its scroll. */}
      <div className={cn('@container min-w-0', isPanelOpen && 'max-md:invisible')}>
        <TasksPage
          key={workspaceId}
          workspaceId={workspaceId}
          search={search}
          deletedTitle={deletedTitle}
          onSearch={(changed) => {
            void navigate({ to: '.', search: changed, resetScroll: false });
          }}
        />
      </div>
      <DeletionNoticeProvider value={tellDeleted}>
        <Outlet />
      </DeletionNoticeProvider>
    </div>
  );
}
