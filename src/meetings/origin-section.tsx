import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useId, useRef } from 'react';
import { profileQuery } from '../auth/profile';
import type { TaskOrigin } from '../tasks/task';
import { momentInWords, timeSince } from '../ui/day';
import { NotAnswering } from '../ui/not-answering';
import { membersQuery } from '../workspaces/members';
import { whoInWords } from '../workspaces/who';
import { besideMeeting } from './beside-meeting';
import type { Meeting } from './meeting';
import { turnId } from './transcript';
import { useWordsOfMoment, type WordsOfMoment } from './words-of-moment';
import { meetingInWords } from './words';

type OriginSectionProps = { workspaceId: string; origin: TaskOrigin };

/** The words a task came from, with the way back to them in the transcript. */
export function OriginSection({ workspaceId, origin }: OriginSectionProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const words = useWordsOfMoment({ workspaceId, meetingId: origin.meetingId, moment: origin });

  return (
    <section aria-labelledby={headingId} className="grid gap-2">
      <h3 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
        From a meeting
      </h3>
      <Words words={words} origin={origin} />
      {words.state === 'not-loaded' && (
        <NotAnswering
          isRetrying={words.isRetrying}
          onRetry={() => {
            heading.current?.focus({ preventScroll: true });
            words.retry();
          }}
        />
      )}
    </section>
  );
}

function Words({ words, origin }: { words: WordsOfMoment; origin: TaskOrigin }) {
  switch (words.state) {
    case 'loading':
      // Not a live region: the task's status is the one the panel announces.
      return <p className="text-muted-foreground">Loading the words…</p>;
    case 'there':
      return (
        <blockquote className="flex flex-col gap-1 border-l-2 pl-3">
          {/* All of it stands in the transcript, a link away. */}
          <p lang={words.language} className="line-clamp-6 wrap-anywhere">
            <mark className="bg-mark text-mark-foreground">{words.turn.text}</mark>
          </p>
          <footer>
            <WhoAndWhere
              meeting={words.meeting}
              userId={origin.userId}
              saidAt={words.turn.startedAt}
              hash={turnId(words.turn)}
            />
          </footer>
        </blockquote>
      );
    case 'not-loaded':
    case 'not-there':
      return (
        <div className="flex flex-col gap-1">
          <p>{whyNoWords(words)}</p>
          {words.meeting !== undefined && (
            <WhoAndWhere meeting={words.meeting} userId={origin.userId} saidAt={origin.saidAt} />
          )}
        </div>
      );
  }
}

function whyNoWords({
  state,
  meeting,
}: Extract<WordsOfMoment, { state: 'not-loaded' | 'not-there' }>): string {
  if (state === 'not-loaded') {
    return 'The words didn’t load.';
  }
  return meeting === undefined
    ? 'This meeting isn’t here, or you can’t see it.'
    : 'These words aren’t in the transcript any more.';
}

type WhoAndWhereProps = {
  meeting: Meeting;
  /** Who said the words. */
  userId: string;
  /** The start of the turn, as the transcript shows it, or else what the task keeps. */
  saidAt: Date;
  /** Where the words stand on the meeting's page. */
  hash?: string;
};

function WhoAndWhere({ meeting, userId, saidAt, hash }: WhoAndWhereProps) {
  const { data: user } = useQuery(profileQuery);
  const { data: members } = useQuery(membersQuery(meeting.workspaceId));
  const who = whoInWords(userId, { userId: user?.id, members });

  return (
    <p className="flex flex-wrap justify-between gap-x-3 wrap-anywhere text-muted-foreground">
      <span>
        {who}, {timeSince(meeting.startedAt, saidAt)}
      </span>
      <Link
        {...besideMeeting(meeting.workspaceId, meeting.id)}
        {...(hash !== undefined && { hash })}
        // The page does it once the words are there, and not again after Back.
        hashScrollIntoView={false}
        className="text-foreground underline underline-offset-4 pointer-coarse:py-3"
      >
        {meeting.name === undefined
          ? meetingInWords(meeting)
          : `${meeting.name}, ${momentInWords(meeting.startedAt)}`}
      </Link>
    </p>
  );
}
