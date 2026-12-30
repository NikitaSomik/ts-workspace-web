import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { profileQuery } from '../auth/profile';
import { MeetingPage } from '../meetings/meeting-page';
import { DeletionNoticeProvider, useDeletionNotice } from '../tasks/deletion-notice';
import { PageWithPanel } from '../ui/page-with-panel';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/meetings_/$meetingId')({
  component: OpenMeeting,
});

function OpenMeeting() {
  const { workspaceId, meetingId } = Route.useParams();
  const { data: user } = useSuspenseQuery(profileQuery);
  const { deletedTitle, tellDeleted } = useDeletionNotice();

  return (
    <DeletionNoticeProvider value={tellDeleted}>
      <PageWithPanel>
        <MeetingPage
          key={meetingId}
          workspaceId={workspaceId}
          meetingId={meetingId}
          userId={user.id}
          deletedTitle={deletedTitle}
        />
      </PageWithPanel>
    </DeletionNoticeProvider>
  );
}
