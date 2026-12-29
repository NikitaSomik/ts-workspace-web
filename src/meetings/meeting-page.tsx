import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Badge } from '#components/ui/badge';
import { durationInWords, momentInWords } from '../ui/day';
import { NotAnswering } from '../ui/not-answering';
import { PageState } from '../ui/page-state';
import { focusPageTitle, focusPageTitleFrom, PageTitle } from '../ui/page-title';
import { membersQuery } from '../workspaces/members';
import { whoInWords } from '../workspaces/who';
import { EndMeetingButton } from './end-meeting-button';
import type { Meeting } from './meeting';
import { meetingQuery } from './meeting-list';
import { meetingInWords, recordingInWords } from './words';

type MeetingPageProps = {
  workspaceId: string;
  meetingId: string;
  /** Who is signed in. */
  userId: string;
};

export function MeetingPage({ workspaceId, meetingId, userId }: MeetingPageProps) {
  const meeting = useQuery(meetingQuery(meetingId));

  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <Link
        to="/workspaces/$workspaceId/meetings"
        params={{ workspaceId }}
        className="flex items-center gap-1.5 self-start text-muted-foreground underline-offset-4 hover:underline pointer-coarse:min-h-11"
      >
        <ArrowLeftIcon className="size-4" />
        All meetings
      </Link>
      {meeting.isPending && (
        <PageState>
          <output>Loading…</output>
        </PageState>
      )}
      {meeting.isLoadingError && (
        <>
          <PageTitle>This meeting didn’t open</PageTitle>
          <NotAnswering
            onRetry={() => {
              focusPageTitle();
              void meeting.refetch();
            }}
          />
        </>
      )}
      {meeting.data !== undefined && (
        <Content meeting={meeting.data} workspaceId={workspaceId} userId={userId} />
      )}
    </div>
  );
}

type ContentProps = { meeting: Meeting | null; workspaceId: string; userId: string };

function Content({ meeting, workspaceId, userId }: ContentProps) {
  // A meeting of another workspace the user is in is not looked at from this one.
  if (meeting === null || meeting.workspaceId !== workspaceId) {
    // The key makes it a heading of its own, which takes the focus.
    return <PageTitle key="not-here">This meeting isn’t here, or you can’t see it</PageTitle>;
  }
  return <Facts meeting={meeting} userId={userId} />;
}

function Facts({ meeting, userId }: { meeting: Meeting; userId: string }) {
  const { startedAt, endedAt } = meeting;
  const { data: members } = useQuery(membersQuery(meeting.workspaceId));
  const hasEnded = meeting.status === 'ended';
  const isCreator = meeting.creatorId === userId;
  const hadEnded = useRef(hasEnded);

  // The button that ended it goes away with the focus, and the keyboard goes on from the heading.
  useEffect(() => {
    if (hasEnded && !hadEnded.current) {
      focusPageTitleFrom(null);
    }
    hadEnded.current = hasEnded;
  }, [hasEnded]);

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <PageTitle>{meetingInWords(meeting)}</PageTitle>
        <output>
          <Badge variant={hasEnded ? 'secondary' : 'default'}>{hasEnded ? 'Ended' : 'Now'}</Badge>
        </output>
      </div>
      <dl className="grid gap-3">
        <Fact term="Started">
          {momentInWords(startedAt)}, by{' '}
          {isCreator ? 'you' : whoInWords(meeting.creatorId, { userId, members })}
        </Fact>
        {endedAt !== undefined && (
          <Fact term="Ended">
            {momentInWords(endedAt)} ({durationInWords(startedAt, endedAt).toLowerCase()})
          </Fact>
        )}
        <Fact term="Recording">{recordingInWords(meeting.recording, hasEnded)}</Fact>
      </dl>
      {!hasEnded && isCreator && (
        <div>
          <EndMeetingButton meeting={meeting} />
        </div>
      )}
    </>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{term}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}
