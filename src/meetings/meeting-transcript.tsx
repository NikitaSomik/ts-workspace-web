import { useQuery, type Query } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { timeSince } from '../ui/day';
import { NotAnswering } from '../ui/not-answering';
import { PersonAvatar } from '../ui/person-avatar';
import { memberName, membersQuery } from '../workspaces/members';
import { whoInWords, type Names } from '../workspaces/who';
import type { Meeting } from './meeting';
import { meetingQuery } from './meeting-list';
import {
  LONGEST_WAIT,
  pauseAfter,
  transcriptQuery,
  type Transcript,
  type Turn,
} from './transcript';
import { transcriptInWords } from './words';

type MeetingTranscriptProps = {
  /** One that was recorded and has ended. */
  meeting: Meeting;
  /** Who is signed in. */
  userId: string;
};

/** What was said in the meeting. While it is being written, it is asked for again and again. */
export function MeetingTranscript({ meeting, userId }: MeetingTranscriptProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const { data: members } = useQuery(membersQuery(meeting.workspaceId));
  const { transcript, isLate, hasFailed, retry } = useTranscript(meeting);
  const names = { userId, members };

  return (
    <section aria-labelledby={headingId} className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
          Transcript
        </h2>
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
            heading.current?.focus({ preventScroll: true });
            retry();
          }}
        />
      )}
      {transcript?.state === 'written' && transcript.turns.length > 0 && (
        <ol className="flex flex-col gap-5">
          {transcript.turns.map((turn) => (
            <Said
              key={`${turn.userId} ${turn.startedAt.getTime()}`}
              turn={turn}
              since={meeting.startedAt}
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
  /** The start of the meeting. */
  since: Date;
  language: string | undefined;
  names: Names;
};

function Said({ turn: { userId, startedAt, text }, since, language, names }: SaidProps) {
  return (
    <li className="flex gap-3">
      <PersonAvatar name={memberName(userId, names.members)} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold wrap-anywhere">{whoInWords(userId, names)}</span>
          <span className="text-muted-foreground tabular-nums">{timeSince(since, startedAt)}</span>
        </p>
        <p lang={language} className="wrap-anywhere">
          {text}
        </p>
      </div>
    </li>
  );
}
