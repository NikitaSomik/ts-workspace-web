import { queryOptions, useQuery } from '@tanstack/react-query';
import { transcript } from '../api/client';
import { documentOf } from '../api/document-of';
import type { components } from '../api/generated/transcript';
import type { TaskOrigin } from '../tasks/task';
import type { MeetingLanguage } from './meeting';

type Phrase = { userId: string; startedAt: Date; endedAt: Date; text: string };

/** What one person said until someone else spoke or it was silent for long. */
export type Turn = Phrase;

export type Transcript =
  | { state: 'being-written' | 'failed' }
  | {
      state: 'written';
      /** Missing when none was chosen and nobody was heard. */
      language: MeetingLanguage | undefined;
      /** Whose sound was lost, all of it or a part. */
      lostUserIds: string[];
      turns: Turn[];
    };

/** The transcript of a meeting, or `null` when there is none for this user. */
export const transcriptQuery = (meetingId: string) =>
  queryOptions({
    queryKey: ['meetings', meetingId, 'transcript'],
    queryFn: async ({ signal }): Promise<Transcript | null> => {
      const answer = await transcript.GET('/api/v1/meetings/{meeting_id}/transcript', {
        params: { path: { meeting_id: meetingId } },
        signal,
      });
      return answer.response.status === 404 ? null : transcriptFrom(documentOf(answer).data);
    },
    // One that is written never changes, and may be long.
    staleTime: ({ state }) => (state.data?.state === 'written' ? Infinity : 0),
  });

function transcriptFrom({
  attributes: { status, language, lost_user_ids, phrases },
}: components['schemas']['TranscriptResource']): Transcript {
  switch (status) {
    case 'queued':
    case 'processing':
      return { state: 'being-written' };
    case 'failed':
      return { state: 'failed' };
    case 'done':
      return {
        state: 'written',
        language: language ?? undefined,
        lostUserIds: lost_user_ids.map(String),
        turns: turnsOf(
          phrases.map(({ user_id, started_at, ended_at, text }) => ({
            userId: String(user_id),
            startedAt: new Date(started_at),
            endedAt: new Date(ended_at),
            text,
          })),
        ),
      };
  }
}

/** In milliseconds. */
const LONGEST_PAUSE = 30_000;

function turnsOf(phrases: Phrase[]): Turn[] {
  const turns: Turn[] = [];
  for (const phrase of phrases) {
    const turn = turns.at(-1);
    if (turn !== undefined && goesOn(turn, phrase)) {
      turn.text += ` ${phrase.text}`;
      // A phrase may lie inside the one before it.
      if (phrase.endedAt > turn.endedAt) {
        turn.endedAt = phrase.endedAt;
      }
    } else {
      turns.push({ ...phrase });
    }
  }
  return turns;
}

const goesOn = (turn: Turn, next: Phrase) =>
  turn.userId === next.userId && next.startedAt.getTime() - turn.endedAt.getTime() <= LONGEST_PAUSE;

/** Who was speaking, and when: an origin without its meeting. */
export type Moment = Omit<TaskOrigin, 'meetingId'>;

/** The turn that was going on. Where one ends as the next begins, it is the next. */
export const turnOf = (turns: Turn[], { userId, saidAt }: Moment): Turn | undefined =>
  turns.findLast(
    (turn) => turn.userId === userId && turn.startedAt <= saidAt && saidAt <= turn.endedAt,
  );

/** The id of the turn on the page. */
export const turnId = ({ userId, startedAt }: Turn) => `said-${userId}-${startedAt.getTime()}`;

/** The turn that was going on, once the transcript has been read; reads nothing itself. */
export function useTurnOf(meetingId: string, moment: Moment | undefined): Turn | undefined {
  const { data } = useQuery({ ...transcriptQuery(meetingId), enabled: false });
  return moment !== undefined && data?.state === 'written' ? turnOf(data.turns, moment) : undefined;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
export const LONGEST_WAIT = 60 * MINUTE;

/**
 * How long to wait before asking again, in milliseconds: the longer it has taken, the longer it may
 * still take. `false` when it has taken too long to go on asking.
 */
export const pauseAfter = (waited: number): number | false =>
  waited >= LONGEST_WAIT ? false : Math.min(MINUTE, Math.max(10 * SECOND, waited / 10));
