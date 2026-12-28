import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import type { Meeting } from './meeting';
import { endMeeting } from './meeting-changes';
import { meetingQuery, workspaceMeetingsKey } from './meeting-list';

export function EndMeetingButton({ meeting }: { meeting: Meeting }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const { queryKey } = meetingQuery(meeting.id);
  const ending = useMutation({
    mutationFn: () => endMeeting(meeting.id),
    onSuccess: async (outcome) => {
      void queryClient.invalidateQueries({ queryKey: workspaceMeetingsKey(meeting.workspaceId) });
      // An answer still on its way may be from before the end.
      await queryClient.cancelQueries({ queryKey });
      switch (outcome) {
        case 'ended':
          await showEnded();
          break;
        case 'not-here':
          queryClient.setQueryData(queryKey, null);
          break;
      }
    },
  });

  /** When it ended is known to Meet alone; that it has ended is shown even if Meet does not say. */
  async function showEnded() {
    try {
      await queryClient.fetchQuery({ ...meetingQuery(meeting.id), staleTime: 0, retry: false });
    } catch {
      queryClient.setQueryData(queryKey, { ...meeting, endedAt: new Date() });
      void queryClient.invalidateQueries({ queryKey });
    }
  }

  return (
    <>
      <Button
        variant="destructive"
        aria-haspopup="dialog"
        onClick={() => {
          setIsAsking(true);
        }}
      >
        End for everyone
      </Button>
      <Question
        isOpen={isAsking}
        title="End this meeting for everyone?"
        yes="End for everyone"
        no="Keep it going"
        tone="losing"
        isSending={ending.isPending}
        refusal={ending.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          ending.mutate();
        }}
        onNo={() => {
          ending.reset();
          setIsAsking(false);
        }}
      >
        Whoever is in it is disconnected, and nobody can join it again.
      </Question>
    </>
  );
}
