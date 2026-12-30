import { useQuery, type Query } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { cn } from 'cn';
import { PlusIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { buttonVariants } from '#components/ui/button';
import { DeletedNotice } from '../tasks/deleted-notice';
import { StatusIcon } from '../tasks/status-icon';
import { STATUS_NAMES, type Task } from '../tasks/task';
import { rowId } from '../tasks/task-group';
import { meetingTasksQuery } from '../tasks/task-list';
import { timeSince } from '../ui/day';
import { moveFocus } from '../ui/focus';
import { NotAnswering } from '../ui/not-answering';
import { PersonAvatar } from '../ui/person-avatar';
import { memberName, membersQuery } from '../workspaces/members';
import { whoInWords, type Names } from '../workspaces/who';
import { useMayWorkOnTasks } from '../workspaces/workspaces';
import type { Meeting } from './meeting';
import { meetingQuery } from './meeting-list';
import {
  LONGEST_WAIT,
  pauseAfter,
  transcriptQuery,
  turnId,
  turnOf,
  type Transcript,
  type Turn,
} from './transcript';
import { newTaskLinkId } from './task-from-words-panel';
import { searchOf } from './moment-search';
import { transcriptInWords } from './words';

type MeetingTranscriptProps = {
  /** One that was recorded and has ended. */
  meeting: Meeting;
  /** Who is signed in. */
  userId: string;
  /** The title of a task deleted a moment ago from the panel. */
  deletedTitle: string | undefined;
};

/** What was said in the meeting. While it is being written, it is asked for again and again. */
export function MeetingTranscript({ meeting, userId, deletedTitle }: MeetingTranscriptProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const { data: members } = useQuery(membersQuery(meeting.workspaceId));
  const { transcript, isLate, hasFailed, retry } = useTranscript(meeting);
  const names = { userId, members };
  const turns = transcript?.state === 'written' ? transcript.turns : [];
  const tasks = useQuery({
    ...meetingTasksQuery(meeting.workspaceId, meeting.id),
    enabled: turns.length > 0,
  });
  const tasksOfTurns = Map.groupBy(
    tasks.data ?? [],
    ({ origin }) => origin && turnOf(turns, origin),
  );
  // Of the page as it is shown: on the way here a panel may still cover the words.
  const hash = useRouterState({ select: ({ resolvedLocation }) => resolvedLocation?.hash });
  const mayWorkOnTasks = useMayWorkOnTasks(meeting.workspaceId);
  const focusHeading = () => {
    heading.current?.focus({ preventScroll: true });
  };

  return (
    <section aria-labelledby={headingId} className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
            Transcript
          </h2>
          {tasks.isLoading && <output className="text-muted-foreground">Loading tasks…</output>}
        </div>
        <div aria-live="polite" className="text-muted-foreground empty:hidden">
          {!hasFailed && <p>{stateInWords(transcript, isLate)}</p>}
        </div>
        {transcript?.state === 'written' && (
          <LostSound userIds={transcript.lostUserIds} names={names} />
        )}
      </div>
      {hasFailed && (
        <NotAnswering
          onRetry={() => {
            focusHeading();
            retry();
          }}
        />
      )}
      {tasks.isLoadingError && (
        <div className="flex flex-col gap-2">
          <p>The tasks created from these words aren’t shown.</p>
          <NotAnswering
            onRetry={() => {
              focusHeading();
              void tasks.refetch();
            }}
          />
        </div>
      )}
      {deletedTitle !== undefined && (
        <div className="sticky top-2 z-10">
          <DeletedNotice title={deletedTitle} />
        </div>
      )}
      {transcript?.state === 'written' && turns.length > 0 && (
        <ol className="-mx-3 flex flex-col gap-1">
          {turns.map((turn) => (
            <Said
              key={turnId(turn)}
              turn={turn}
              isLinkedTo={turnId(turn) === hash}
              meeting={meeting}
              tasks={tasksOfTurns.get(turn) ?? []}
              mayCreateTask={mayWorkOnTasks}
              language={transcript.language}
              names={names}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/** Meet first hands the recording over to Transcript, which then writes. */
function useTranscript({ id, recording }: Meeting) {
  const [waitingSince] = useState(() => Date.now());
  const isHandedOver = recording?.state === 'handed_over';
  // Whoever has been told to wait is not told of the first read of the transcript, nor of its failure.
  const [hasWaitedForMeet] = useState(!isHandedOver);
  const pauseSince = ({ state }: Pick<Query, 'state'>) =>
    pauseAfter(lastAnswered(state) - waitingSince);

  const meeting = useQuery({
    ...meetingQuery(id),
    // The page has just read it.
    refetchOnMount: false,
    refetchInterval: (query) => (isHandedOver ? false : pauseSince(query)),
  });
  const isAwaited = (answer: Transcript | null | undefined) =>
    answer === undefined ? hasWaitedForMeet : answer?.state === 'being-written';
  const transcript = useQuery({
    ...transcriptQuery(id),
    enabled: isHandedOver,
    refetchInterval: (query) => (isAwaited(query.state.data) ? pauseSince(query) : false),
  });

  return {
    /** Missing until Transcript has answered for the first time. */
    transcript:
      transcript.data === undefined && hasWaitedForMeet
        ? ({ state: 'being-written' } as const)
        : transcript.data,
    isLate: lastAnswered(isHandedOver ? transcript : meeting) - waitingSince >= LONGEST_WAIT,
    hasFailed: transcript.isLoadingError && !hasWaitedForMeet,
    retry: () => {
      void transcript.refetch();
    },
  };
}

const lastAnswered = (query: { dataUpdatedAt: number; errorUpdatedAt: number }) =>
  Math.max(query.dataUpdatedAt, query.errorUpdatedAt);

function stateInWords(transcript: Transcript | null | undefined, isLate: boolean): string {
  if (transcript === undefined) {
    return 'Loading…';
  }
  return transcriptInWords(transcript, isLate);
}

function LostSound({ userIds, names }: { userIds: string[]; names: Names }) {
  const people = [...new Set(userIds.map((userId) => whoInWords(userId, names)))];
  return (
    people.length > 0 && (
      <p className="wrap-anywhere text-muted-foreground">
        Some sound was lost, so words may be missing from: {people.join(', ')}.
      </p>
    )
  );
}

type SaidProps = {
  turn: Turn;
  /** Whether the address leads to these words. */
  isLinkedTo: boolean;
  meeting: Meeting;
  /** Those created from these words. */
  tasks: Task[];
  mayCreateTask: boolean;
  language: string | undefined;
  names: Names;
};

function Said({ turn, isLinkedTo, meeting, tasks, mayCreateTask, language, names }: SaidProps) {
  const { userId, startedAt, text } = turn;
  const who = whoInWords(userId, names);
  const when = timeSince(meeting.startedAt, startedAt);
  const item = useRef<HTMLLIElement>(null);

  // The browser looks for the place in the address before the transcript is there.
  useEffect(() => {
    if (isLinkedTo && item.current !== null) {
      leadTo(item.current);
    }
  }, [isLinkedTo]);

  return (
    <li
      ref={item}
      id={turnId(turn)}
      tabIndex={-1}
      aria-current={isLinkedTo ? 'location' : undefined}
      className="flex scroll-mt-12 gap-3 rounded-2xl px-3 py-2 outline-none has-aria-[current]:bg-accent aria-[current]:bg-accent"
    >
      <PersonAvatar name={memberName(userId, names.members)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-semibold wrap-anywhere">{who}</span>
            <span className="text-muted-foreground tabular-nums">{when}</span>
          </p>
          {mayCreateTask && (
            <Link
              id={newTaskLinkId(turn)}
              to="/workspaces/$workspaceId/meetings/$meetingId/tasks/new"
              params={{ workspaceId: meeting.workspaceId, meetingId: meeting.id }}
              search={searchOf({ userId, saidAt: startedAt })}
              resetScroll={false}
              aria-label={`Create task: ${who}, ${when}`}
              className={cn(buttonVariants({ variant: 'ghost' }), '-my-1.5 text-muted-foreground')}
            >
              <PlusIcon />
              Create task
            </Link>
          )}
        </div>
        <p lang={language} className="wrap-anywhere">
          {tasks.length > 0 ? <mark className="bg-mark text-mark-foreground">{text}</mark> : text}
        </p>
        {tasks.length > 0 && (
          <ul className="flex flex-col gap-1">
            {tasks.map((task) => (
              <TaskOfWords key={task.id} task={task} meetingId={meeting.id} />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/** Unless the user is somewhere else on the page by now, as after Back or a long wait. */
function leadTo(words: HTMLElement) {
  // A panel that has just closed gives the focus back to the task's link under the words.
  const isAtTheWords = words.contains(document.activeElement);
  moveFocus({ to: words, from: isAtTheWords ? words : document.querySelector('h1') });
  if (document.activeElement === words) {
    words.scrollIntoView({ block: 'start' });
  }
}

function TaskOfWords({ task, meetingId }: { task: Task; meetingId: string }) {
  return (
    <li className="flex items-start gap-2 pointer-coarse:py-3">
      <span className="flex h-lh items-center">
        <StatusIcon status={task.status} />
      </span>
      <p className="min-w-0 wrap-anywhere">
        <Link
          id={rowId(task.id)}
          to="/workspaces/$workspaceId/meetings/$meetingId/tasks/$taskId"
          params={{ workspaceId: task.workspaceId, meetingId, taskId: task.id }}
          resetScroll={false}
          className="underline underline-offset-4 aria-[current]:font-semibold pointer-coarse:py-3"
        >
          {task.title}
        </Link>{' '}
        <span className="text-muted-foreground">{STATUS_NAMES[task.status]}</span>
      </p>
    </li>
  );
}
