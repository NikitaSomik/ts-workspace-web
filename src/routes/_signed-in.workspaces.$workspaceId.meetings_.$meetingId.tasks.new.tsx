import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { profileQuery } from '../auth/profile';
import { TaskFromWordsPanel } from '../meetings/task-from-words-panel';
import { momentOf, parseMomentSearch } from '../meetings/moment-search';

export const Route = createFileRoute(
  '/_signed-in/workspaces/$workspaceId/meetings_/$meetingId/tasks/new',
)({
  validateSearch: parseMomentSearch,
  component: NewTaskFromWords,
});

function NewTaskFromWords() {
  const { workspaceId, meetingId } = Route.useParams();
  const search = Route.useSearch();
  const { data: user } = useSuspenseQuery(profileQuery);
  return (
    <TaskFromWordsPanel
      key={JSON.stringify([meetingId, search])}
      workspaceId={workspaceId}
      meetingId={meetingId}
      moment={momentOf(search)}
      userId={user.id}
    />
  );
}
