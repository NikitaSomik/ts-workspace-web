import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Button } from '#components/ui/button';
import { Message } from '../ui/message';
import { UNAVAILABLE } from '../ui/words';
import type { Meeting } from './meeting';
import { joinMeeting } from './meeting-changes';
import { showEnded, showNotHere } from './meeting-list';
import { DeviceCheck } from './room/device-check';
import type { DeviceChoices } from './room/devices';
import type { Access } from './room/line';

type JoinMeetingProps = {
  meeting: Meeting;
  choices: DeviceChoices;
  onChoose: Dispatch<SetStateAction<DeviceChoices>>;
  onLetIn: (access: Access) => void;
  /** What else can be done with the meeting, beside joining it. */
  children: ReactNode;
};

/** What stands before the call: the user's devices, and the button that takes them in. */
export function JoinMeeting({ meeting, choices, onChoose, onLetIn, children }: JoinMeetingProps) {
  const queryClient = useQueryClient();
  const joining = useMutation({
    mutationFn: () => joinMeeting(meeting.id),
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case 'let-in':
          break;
        case 'ended':
          await showEnded(queryClient, meeting);
          break;
        case 'not-here':
          await showNotHere(queryClient, meeting);
          break;
      }
    },
  });

  const join = () => {
    joining.mutate(undefined, {
      onSuccess: (outcome) => {
        if (outcome.kind === 'let-in') {
          onLetIn({ url: outcome.url, token: outcome.token });
        }
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <DeviceCheck choices={choices} onChange={onChoose} />
      {joining.isError && <Message>{UNAVAILABLE}</Message>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={joining.isPending} onClick={join}>
          Join meeting
        </Button>
        {children}
      </div>
    </div>
  );
}
