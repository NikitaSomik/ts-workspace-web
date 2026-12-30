import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeftIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge } from '#components/ui/badge';
import { durationInWords, momentInWords } from '../ui/day';
import { Notice } from '../ui/message';
import { NotAnswering } from '../ui/not-answering';
import { PageState } from '../ui/page-state';
import { focusPageTitle, focusPageTitleFrom, PageTitle } from '../ui/page-title';
import { membersQuery } from '../workspaces/members';
import { whoInWords } from '../workspaces/who';
import { EndMeetingButton } from './end-meeting-button';
import { JoinMeeting } from './join-meeting';
import { mayHaveTranscript, type Meeting } from './meeting';
import { meetingQuery, showEnded } from './meeting-list';
import { MeetingTranscript } from './meeting-transcript';
import { CallScreen } from './room/call-screen';
import type { DeviceChoices } from './room/devices';
import type { Access } from './room/line';
import { Line } from './room/line-context';
import {
  limitsInWords,
  meetingInWords,
  partingInWords,
  recordingInWords,
  type Parting,
} from './words';

type MeetingPageProps = {
  workspaceId: string;
  meetingId: string;
  /** Who is signed in. */
  userId: string;
  /** The title of a task deleted a moment ago from the panel. */
  deletedTitle: string | undefined;
};

export function MeetingPage({ workspaceId, meetingId, userId, deletedTitle }: MeetingPageProps) {
  const meeting = useQuery(meetingQuery(meetingId));

  if (meeting.isPending) {
    return (
      <Layout workspaceId={workspaceId}>
        <PageState>
          <output>Loading…</output>
        </PageState>
      </Layout>
    );
  }
  if (meeting.isLoadingError) {
    return (
      <Layout workspaceId={workspaceId}>
        <PageTitle>This meeting didn’t open</PageTitle>
        <NotAnswering
          onRetry={() => {
            focusPageTitle();
            void meeting.refetch();
          }}
        />
      </Layout>
    );
  }
  // A meeting of another workspace the user is in is not looked at from this one.
  if (meeting.data === null || meeting.data.workspaceId !== workspaceId) {
    return (
      <Layout workspaceId={workspaceId}>
        {/* The key makes it a heading of its own, which takes the focus. */}
        <PageTitle key="not-here">This meeting isn’t here, or you can’t see it</PageTitle>
      </Layout>
    );
  }
  return <OpenedMeeting meeting={meeting.data} userId={userId} deletedTitle={deletedTitle} />;
}

type LayoutProps = { workspaceId: string; children: ReactNode };

function Layout({ workspaceId, children }: LayoutProps) {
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
      {children}
    </div>
  );
}

const FIRST_CHOICES: DeviceChoices = {
  microphone: { isOn: true, deviceId: undefined },
  camera: { isOn: false, deviceId: undefined },
};

type OpenedMeetingProps = {
  meeting: Meeting;
  userId: string;
  deletedTitle: string | undefined;
};

/** The call opens at the meeting's own address, in place of its page. */
function OpenedMeeting({ meeting, userId, deletedTitle }: OpenedMeetingProps) {
  const queryClient = useQueryClient();
  const [choices, setChoices] = useState(FIRST_CHOICES);
  const [access, setAccess] = useState<Access>();
  const [parting, setParting] = useState<Parting>();

  const leave = (why: Parting) => {
    setAccess(undefined);
    setParting(why);
    // Whoever has just left a call does not expect the camera to come on again.
    setChoices((before) => ({ ...before, camera: { ...before.camera, isOn: false } }));
  };

  // What was chosen while Meet was answering counts as well.
  const entry = useMemo(
    () => (access === undefined ? undefined : { ...access, devices: choices }),
    [access, choices],
  );

  if (entry !== undefined) {
    return (
      <Line
        entry={entry}
        onCut={(why) => {
          leave(why);
          if (why === 'ended') {
            void showEnded(queryClient, meeting);
          }
        }}
      >
        {(call) => (
          <CallScreen
            meeting={meeting}
            userId={userId}
            call={call}
            onLeave={() => {
              leave('left');
            }}
          />
        )}
      </Line>
    );
  }
  return (
    <Layout workspaceId={meeting.workspaceId}>
      <Facts meeting={meeting} userId={userId}>
        {parting !== undefined && <Notice>{partingInWords(parting, meeting)}</Notice>}
      </Facts>
      {meeting.status === 'open' && (
        <JoinMeeting
          meeting={meeting}
          choices={choices}
          onChoose={setChoices}
          onLetIn={(given) => {
            setParting(undefined);
            setAccess(given);
          }}
        >
          {meeting.creatorId === userId && <EndMeetingButton meeting={meeting} />}
        </JoinMeeting>
      )}
      {mayHaveTranscript(meeting) && (
        <MeetingTranscript meeting={meeting} userId={userId} deletedTitle={deletedTitle} />
      )}
    </Layout>
  );
}

type FactsProps = Omit<OpenedMeetingProps, 'deletedTitle'> & { children: ReactNode };

function Facts({ meeting, userId, children }: FactsProps) {
  const { startedAt, endedAt, limits } = meeting;
  const { data: members } = useQuery(membersQuery(meeting.workspaceId));
  const hasEnded = meeting.status === 'ended';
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
      {children}
      <dl className="grid gap-3">
        <Fact term="Started">
          {momentInWords(startedAt)}, by{' '}
          {meeting.creatorId === userId
            ? 'you'
            : whoInWords(meeting.creatorId, { userId, members })}
        </Fact>
        {endedAt !== undefined && (
          <Fact term="Ended">
            {momentInWords(endedAt)} ({durationInWords(startedAt, endedAt).toLowerCase()})
          </Fact>
        )}
        {limits !== undefined && !hasEnded && <Fact term="Limit">{limitsInWords(limits)}</Fact>}
        <Fact term="Recording">{recordingInWords(meeting.recording, hasEnded)}</Fact>
      </dl>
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
