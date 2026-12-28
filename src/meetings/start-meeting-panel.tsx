import { linkOptions, useNavigate } from '@tanstack/react-router';
import { useRef } from 'react';
import { useOnceAllowed } from '../ui/once-allowed';
import { PanelTitle } from '../ui/page-title';
import { Panel } from '../ui/panel';
import { useMayHostMeetings } from '../workspaces/workspaces';
import { StartMeetingForm } from './start-meeting-form';

/** The link in the page's head that opens the form, and gets the focus back. */
export const START_MEETING_LINK_ID = 'start-meeting';

const besideMeetings = (workspaceId: string) =>
  linkOptions({ to: '/workspaces/$workspaceId/meetings', params: { workspaceId } });

export function StartMeetingPanel({ workspaceId }: { workspaceId: string }) {
  const wasAllowed = useOnceAllowed(useMayHostMeetings(workspaceId));
  const navigate = useNavigate();
  const panel = useRef<HTMLElement>(null);

  return (
    <Panel
      ref={panel}
      page={besideMeetings(workspaceId)}
      label="Start a meeting"
      closeLabel="Close the new meeting"
      openedFrom={START_MEETING_LINK_ID}
    >
      {wasAllowed ? (
        <>
          <PanelTitle>Start a meeting</PanelTitle>
          <StartMeetingForm
            workspaceId={workspaceId}
            onStarted={({ id }) => {
              void navigate({
                to: '/workspaces/$workspaceId/meetings/$meetingId',
                params: { workspaceId, meetingId: id },
                // The way back leads to the list, not to the form that is done with.
                replace: true,
                ignoreBlocker: true,
              });
            }}
          />
        </>
      ) : (
        <PanelTitle>You can’t start meetings here</PanelTitle>
      )}
    </Panel>
  );
}
