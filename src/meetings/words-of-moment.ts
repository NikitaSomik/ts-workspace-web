import { useQuery } from '@tanstack/react-query';
import { mayHaveTranscript, type Meeting, type MeetingLanguage } from './meeting';
import { meetingQuery } from './meeting-list';
import { transcriptQuery, turnOf, type Moment, type Turn } from './transcript';

/** What is known of the words; the meeting, when there is one, may be told without them. */
export type WordsOfMoment =
  | { state: 'loading' }
  | {
      state: 'not-loaded';
      meeting: Meeting | undefined;
      isRetrying: boolean;
      retry: () => void;
    }
  | { state: 'not-there'; meeting: Meeting | undefined }
  | {
      state: 'there';
      meeting: Meeting;
      turn: Turn;
      /** What the meeting was held in. */
      language: MeetingLanguage | undefined;
    };

type Place = { workspaceId: string; meetingId: string; moment: Moment | undefined };

/** Reads what was being said at the moment in a meeting of the workspace. */
export function useWordsOfMoment({ workspaceId, meetingId, moment }: Place): WordsOfMoment {
  const meetingRead = useQuery(meetingQuery(meetingId));
  // A meeting of another workspace the user is in is not looked at from this one.
  const meeting = meetingRead.data?.workspaceId === workspaceId ? meetingRead.data : undefined;
  const isHandedOver =
    meeting !== undefined &&
    mayHaveTranscript(meeting) &&
    meeting.recording?.state === 'handed_over';
  const transcriptRead = useQuery({ ...transcriptQuery(meetingId), enabled: isHandedOver });

  const written =
    isHandedOver && transcriptRead.data?.state === 'written' ? transcriptRead.data : undefined;
  const turn = written && moment && turnOf(written.turns, moment);
  if (meeting !== undefined && turn !== undefined) {
    return { state: 'there', meeting, turn, language: written?.language };
  }

  // What was read before may be from the time when the words were not written yet.
  const reads = isHandedOver ? [meetingRead, transcriptRead] : [meetingRead];
  if (reads.some((read) => read.isPending || (read.isFetching && !read.isFetchedAfterMount))) {
    return { state: 'loading' };
  }
  const failed = reads.find((read) => read.isError);
  if (failed !== undefined) {
    return {
      state: 'not-loaded',
      meeting,
      isRetrying: failed.isFetching,
      retry: () => {
        void failed.refetch();
      },
    };
  }
  return { state: 'not-there', meeting };
}
