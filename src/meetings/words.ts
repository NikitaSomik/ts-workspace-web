import { minutesInWords, momentInWords } from '../ui/day';
import type { Limits, Meeting, MeetingLanguage, Recording } from './meeting';
import type { Cut } from './room/line';

export const LONGEST_NAME = 200;

export const LANGUAGE_NAMES: Record<MeetingLanguage, string> = {
  en: 'English',
  de: 'German',
  uk: 'Ukrainian',
};

/** What a meeting is called; one without a name is told by when it began. */
export const meetingInWords = ({ name, startedAt }: Meeting) =>
  name ?? `Meeting, ${momentInWords(startedAt)}`;

/** In characters as Meet counts them, where an emoji is one. */
export const whyNotName = (name: string): string | undefined =>
  Array.from(name).length > LONGEST_NAME ? `Use ${LONGEST_NAME} characters at most.` : undefined;

export function recordingInWords(recording: Recording | undefined, hasEnded: boolean): string {
  if (recording === undefined) {
    return hasEnded ? 'It wasn’t recorded' : 'It isn’t recorded';
  }
  if (recording.state === 'empty') {
    return 'There was no sound to record';
  }
  const language =
    recording.language === undefined ? '' : `, in ${LANGUAGE_NAMES[recording.language]}`;
  return hasEnded ? `Sound was recorded${language}` : `Sound is recorded${language}`;
}

export const limitsInWords = ({ participants, minutes }: Limits) =>
  `Up to ${minutesInWords(minutes)} and ${participants} ${participants === 1 ? 'person' : 'people'}`;

/** Whether it went on for as long as it may, to the seconds Meet takes to notice. */
export const hasRunOut = ({ startedAt, endedAt, limits }: Meeting) =>
  limits !== undefined &&
  endedAt !== undefined &&
  endedAt.getTime() - startedAt.getTime() >= limits.minutes * 60_000;

/** How the user came out of the call. */
export type Parting = 'left' | Cut;

export function partingInWords(parting: Parting, meeting: Meeting): string {
  switch (parting) {
    case 'left':
      return 'You left the meeting.';
    case 'ended':
      if (meeting.endedAt === undefined) {
        return 'The meeting has ended.';
      }
      return hasRunOut(meeting)
        ? 'The time is up: the meeting has reached its limit.'
        : 'The meeting was ended for everyone.';
    case 'taken-over':
      return 'You joined from another tab or device, so the call closed here.';
    case 'lost':
      return 'The connection to the call was lost. Check your network and join again.';
    case 'not-let-in':
      return meeting.limits === undefined
        ? 'The call didn’t let you in. Try again in a minute.'
        : `The call didn’t let you in. It may be full: it holds ${meeting.limits.participants}. Try again when someone leaves.`;
    case 'not-loaded':
      return 'The call didn’t load. Check your network, reload the page and join again.';
    case 'not-connected':
      return 'The call didn’t connect. Check your network and join again.';
  }
}
