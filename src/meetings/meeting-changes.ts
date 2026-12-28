import { meet } from '../api/client';
import { SignedOutError, UnexpectedAnswerError } from '../api/errors';
import { refusedFields } from '../api/refusals';
import { meetingFrom, type Meeting, type MeetingLanguage } from './meeting';

export type NewMeeting = {
  name: string | undefined;
  /** Missing when the meeting is not to be recorded. */
  recording: { language: MeetingLanguage | undefined } | undefined;
};

export type StartingOutcome =
  | { kind: 'started'; meeting: Meeting }
  | { kind: 'invalid'; name: string | undefined }
  /** The user may no longer start meetings here. */
  | { kind: 'not-allowed' }
  /** The workspace is out of the user's reach. */
  | { kind: 'not-here' };

export async function startMeeting(
  workspaceId: string,
  { name, recording }: NewMeeting,
): Promise<StartingOutcome> {
  const { data, error, response } = await meet.POST('/api/v1/meetings', {
    body: {
      workspace_id: workspaceId,
      name: name ?? null,
      recorded: recording !== undefined,
      language: recording?.language ?? null,
    },
  });
  if (data !== undefined) {
    return { kind: 'started', meeting: meetingFrom(data.data) };
  }
  switch (response.status) {
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 403:
      return { kind: 'not-allowed' };
    case 404:
      return { kind: 'not-here' };
    case 422:
      return { kind: 'invalid', name: refusedFields(error, response, ['name']).name };
    default:
      throw new UnexpectedAnswerError(response);
  }
}

/** `ended`: by the user, or by someone or something else before them. */
export type EndingOutcome = 'ended' | 'not-here';

export async function endMeeting(meetingId: string): Promise<EndingOutcome> {
  const { response } = await meet.POST('/api/v1/meetings/{id}/end', {
    params: { path: { id: meetingId } },
  });
  switch (response.status) {
    case 204:
    case 409:
      return 'ended';
    case 401:
      throw new SignedOutError('Nobody is signed in');
    case 404:
      return 'not-here';
    default:
      throw new UnexpectedAnswerError(response);
  }
}
