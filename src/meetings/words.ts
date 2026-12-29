import { momentInWords } from '../ui/day';
import type { Meeting, MeetingLanguage, Recording } from './meeting';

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
