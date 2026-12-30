import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { createTaskFromWords } from '../tasks/task-changes';
import { TaskForm } from '../tasks/task-form';
import { titleFrom } from '../tasks/words';
import { timeSince } from '../ui/day';
import { NotAnswering } from '../ui/not-answering';
import { useOnceAllowed } from '../ui/once-allowed';
import { PanelTitle } from '../ui/page-title';
import { Panel } from '../ui/panel';
import { membersQuery } from '../workspaces/members';
import { whoInWords } from '../workspaces/who';
import { useMayWorkOnTasks } from '../workspaces/workspaces';
import { besideMeeting } from './beside-meeting';
import { mayHaveTranscript, type Meeting, type MeetingLanguage } from './meeting';
import { meetingQuery } from './meeting-list';
import { transcriptQuery, turnId, turnOf, useTurnOf, type Turn, type Moment } from './transcript';

type TaskFromWordsPanelProps = {
  workspaceId: string;
  meetingId: string;
  /** Missing when the address names none. */
  moment: Moment | undefined;
  /** Who is signed in. */
  userId: string;
};

/** Creates a task from what was said in the meeting, beside its transcript. */
export function TaskFromWordsPanel({
  workspaceId,
  meetingId,
  moment,
  userId,
}: TaskFromWordsPanelProps) {
  const wasAllowed = useOnceAllowed(useMayWorkOnTasks(workspaceId));
  const panel = useRef<HTMLElement>(null);
  const turn = useTurnOf(meetingId, moment);

  return (
    <Panel
      ref={panel}
      page={besideMeeting(workspaceId, meetingId)}
      label="New task"
      closeLabel="Close new task"
      openedFrom={turn && newTaskLinkId(turn)}
    >
      {wasAllowed ? (
        <Content
          workspaceId={workspaceId}
          meetingId={meetingId}
          moment={moment}
          userId={userId}
          onRetry={() => {
            panel.current?.focus({ preventScroll: true });
          }}
        />
      ) : (
        <PanelTitle>You can’t create tasks here</PanelTitle>
      )}
    </Panel>
  );
}

/** The link beside the words that opens the form, and gets the focus back. */
export const newTaskLinkId = (turn: Turn) => `task-from-${turnId(turn)}`;

type ContentProps = TaskFromWordsPanelProps & { onRetry: () => void };

function Content({ workspaceId, meetingId, moment, userId, onRetry }: ContentProps) {
  const meeting = useQuery(meetingQuery(meetingId));
  const isHandedOver =
    meeting.data?.workspaceId === workspaceId &&
    mayHaveTranscript(meeting.data) &&
    meeting.data.recording?.state === 'handed_over';
  const transcript = useQuery({ ...transcriptQuery(meetingId), enabled: isHandedOver });

  if (meeting.isPending || (isHandedOver && transcript.isPending)) {
    return <output>Loading…</output>;
  }
  if (meeting.isLoadingError || (isHandedOver && transcript.isLoadingError)) {
    return (
      <>
        <PanelTitle>These words didn’t open</PanelTitle>
        <NotAnswering
          onRetry={() => {
            onRetry();
            void (meeting.isLoadingError ? meeting : transcript).refetch();
          }}
        />
      </>
    );
  }
  const written =
    isHandedOver && transcript.data?.state === 'written' ? transcript.data : undefined;
  const turn = written && moment && turnOf(written.turns, moment);
  if (!meeting.data || turn === undefined) {
    return <PanelTitle key="not-here">These words aren’t in the transcript</PanelTitle>;
  }
  return (
    <NewTask meeting={meeting.data} turn={turn} language={written?.language} userId={userId} />
  );
}

type NewTaskProps = {
  meeting: Meeting;
  turn: Turn;
  /** What the meeting was held in. */
  language: MeetingLanguage | undefined;
  userId: string;
};

function NewTask({
  meeting: { id: meetingId, workspaceId, startedAt },
  turn,
  language,
  userId,
}: NewTaskProps) {
  const navigate = useNavigate();
  const { data: members } = useQuery(membersQuery(workspaceId));
  const placeId = turnId(turn);

  // The transcript gets narrower beside the panel, and its words move.
  useEffect(() => {
    document.getElementById(placeId)?.scrollIntoView({ block: 'nearest' });
  }, [placeId]);

  return (
    <>
      <PanelTitle>New task</PanelTitle>
      <blockquote className="flex flex-col gap-1">
        <p lang={language} className="wrap-anywhere">
          <mark className="bg-mark text-mark-foreground">{turn.text}</mark>
        </p>
        <footer className="wrap-anywhere text-muted-foreground">
          {whoInWords(turn.userId, { userId, members })}, {timeSince(startedAt, turn.startedAt)}
        </footer>
      </blockquote>
      <TaskForm
        place={{ workspaceId, taskId: undefined }}
        filledWith={{ title: titleFrom(turn.text), description: undefined, dueDate: undefined }}
        titleIs="suggested"
        address="path-and-search"
        submitLabel="Create task"
        send={(details) =>
          createTaskFromWords(workspaceId, details, {
            meetingId,
            userId: turn.userId,
            saidAt: turn.startedAt,
          })
        }
        onSaved={({ id }) => {
          void navigate({
            to: '/workspaces/$workspaceId/meetings/$meetingId/tasks/$taskId',
            params: { workspaceId, meetingId, taskId: id },
            // The way back leads to the transcript, not to the form that is done with.
            replace: true,
            resetScroll: false,
            ignoreBlocker: true,
          });
        }}
      />
    </>
  );
}
