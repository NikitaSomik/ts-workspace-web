import { linkOptions } from '@tanstack/react-router';
import { useRef } from 'react';
import { useOnceAllowed } from '../ui/once-allowed';
import { PanelTitle } from '../ui/page-title';
import { Panel } from '../ui/panel';
import { useMayManageWorkspace } from '../workspaces/workspaces';
import { InviteForm } from './invite-form';
import { INVITE_LINK_ID } from './invite-link';

export function InvitePanel({ workspaceId }: { workspaceId: string }) {
  const wasAllowed = useOnceAllowed(useMayManageWorkspace(workspaceId));
  const panel = useRef<HTMLElement>(null);

  return (
    <Panel
      ref={panel}
      page={linkOptions({ to: '/workspaces/$workspaceId/members', params: { workspaceId } })}
      label="Invite people"
      closeLabel="Close the form"
      openedFrom={INVITE_LINK_ID}
    >
      {wasAllowed ? (
        <>
          <PanelTitle>Invite people</PanelTitle>
          <InviteForm workspaceId={workspaceId} />
        </>
      ) : (
        <PanelTitle>You can’t invite people here</PanelTitle>
      )}
    </Panel>
  );
}
