import { linkOptions } from '@tanstack/react-router';

/** The page of the meeting that a panel closes to. */
export const besideMeeting = (workspaceId: string, meetingId: string) =>
  linkOptions({
    to: '/workspaces/$workspaceId/meetings/$meetingId',
    params: { workspaceId, meetingId },
  });
