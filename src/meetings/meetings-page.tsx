import { useInfiniteQuery, useQuery, type UseInfiniteQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useId } from 'react';
import { buttonVariants } from '#components/ui/button';
import { durationInWords, momentInWords } from '../ui/day';
import { ListGroup } from '../ui/list-group';
import { PageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';
import { membersQuery } from '../workspaces/members';
import { whoInWords, type Names } from '../workspaces/who';
import { useMayHostMeetings } from '../workspaces/workspaces';
import type { Meeting } from './meeting';
import { meetingGroupQuery, type MeetingGroupContent } from './meeting-list';
import { START_MEETING_LINK_ID } from './start-meeting-panel';

type MeetingsPageProps = {
  workspaceId: string;
  /** Who is signed in. */
  userId: string;
};

export function MeetingsPage({ workspaceId, userId }: MeetingsPageProps) {
  const mayHost = useMayHostMeetings(workspaceId);
  const { data: members } = useQuery(membersQuery(workspaceId));
  const open = useInfiniteQuery(meetingGroupQuery(workspaceId, 'open'));
  const ended = useInfiniteQuery(meetingGroupQuery(workspaceId, 'ended'));
  const names = { userId, members };

  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Meetings</PageTitle>
        {mayHost && (
          <Link
            id={START_MEETING_LINK_ID}
            to="/workspaces/$workspaceId/meetings/new"
            params={{ workspaceId }}
            resetScroll={false}
            className={buttonVariants()}
          >
            <PlusIcon />
            Start a meeting
          </Link>
        )}
      </div>
      <Group title="Now" group={open} names={names} />
      <Group title="Ended" group={ended} names={names} />
      {(open.isPending || ended.isPending) && (
        <PageState>
          <output>Loading…</output>
        </PageState>
      )}
      {open.data?.total === 0 && ended.data?.total === 0 && (
        <PageState>
          <p>
            {mayHost
              ? 'No meetings yet. Start one, and your team finds it here.'
              : 'No meetings yet'}
          </p>
        </PageState>
      )}
    </div>
  );
}

type GroupProps = {
  title: string;
  group: UseInfiniteQueryResult<MeetingGroupContent>;
  names: Names;
};

function Group({ title, group, names }: GroupProps) {
  const meetings = group.data?.meetings ?? [];

  return (
    <ListGroup title={title} list={group} shown={meetings.length}>
      {meetings.map((meeting) => (
        <Row key={meeting.id} meeting={meeting} names={names} />
      ))}
    </ListGroup>
  );
}

function Row({ meeting, names }: { meeting: Meeting; names: Names }) {
  const nameId = useId();
  const timeId = useId();

  return (
    <li className="relative grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t px-4 py-1.5 hover:bg-muted/50 @[40rem]:grid-cols-[minmax(0,1fr)_10.5rem_9.5rem_6.5rem]">
      <Link
        id={nameId}
        to="/workspaces/$workspaceId/meetings/$meetingId"
        params={{ workspaceId: meeting.workspaceId, meetingId: meeting.id }}
        // Several meetings without a name are told apart by when they began.
        aria-labelledby={meeting.name === undefined ? `${nameId} ${timeId}` : undefined}
        className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring @max-[40rem]:line-clamp-2 @max-[40rem]:wrap-anywhere @[40rem]:truncate"
      >
        {meeting.name ?? 'Meeting'}
      </Link>
      <span className="truncate text-muted-foreground @max-[40rem]:hidden">
        {whoInWords(meeting.creatorId, names)}
      </span>
      <time
        id={timeId}
        dateTime={meeting.startedAt.toISOString()}
        className="text-right text-muted-foreground"
      >
        {momentInWords(meeting.startedAt)}
      </time>
      <span className="truncate text-right text-muted-foreground @max-[40rem]:hidden">
        {meeting.endedAt !== undefined && durationInWords(meeting.startedAt, meeting.endedAt)}
      </span>
    </li>
  );
}
