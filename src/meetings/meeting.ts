import type { components } from '../api/generated/meet';

export type MeetingStatus = 'open' | 'ended';
export type MeetingLanguage = 'en' | 'de' | 'uk';

export type Recording = {
  /** Missing when it is left to be detected. */
  language: MeetingLanguage | undefined;
  /** `empty`: the meeting ended and nobody had been heard. */
  state: 'recording' | 'handed_over' | 'empty';
};

/** What the workspace's plan allows a meeting, fixed at its start. */
export type Limits = { participants: number; minutes: number };

export type Meeting = {
  id: string;
  workspaceId: string;
  /** The one who started it, and the only one who may end it. */
  creatorId: string;
  name: string | undefined;
  status: MeetingStatus;
  startedAt: Date;
  /** Missing while the meeting is open, and after its end until Meet has said when that was. */
  endedAt: Date | undefined;
  /** Missing when there are none. */
  limits: Limits | undefined;
  /** Missing when it is not recorded. */
  recording: Recording | undefined;
};

export function meetingFrom({
  id,
  attributes,
  relationships,
}: components['schemas']['Meeting']): Meeting {
  return {
    id,
    workspaceId: relationships.workspace.data.id,
    creatorId: relationships.creator.data.id,
    name: attributes.name ?? undefined,
    status: attributes.status,
    startedAt: new Date(attributes.created_at),
    endedAt: attributes.ended_at === null ? undefined : new Date(attributes.ended_at),
    limits: attributes.limits ?? undefined,
    recording:
      attributes.recording_state === null
        ? undefined
        : { language: attributes.language ?? undefined, state: attributes.recording_state },
  };
}

/** Of one that is over: whether it was recorded and there was something to hear. */
export const mayHaveTranscript = ({ status, recording }: Meeting) =>
  status === 'ended' && recording !== undefined && recording.state !== 'empty';
