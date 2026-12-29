import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import type { Meeting } from './meeting';
import { endMeeting } from './meeting-changes';
import { showEnded, showNotHere } from './meeting-list';

export function EndMeetingButton({ meeting }: { meeting: Meeting }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const ending = useMutation({
    mutationFn: () => endMeeting(meeting.id),
    onSuccess: async (outcome) => {
      switch (outcome) {
        case 'ended':
          await showEnded(queryClient, meeting);
          break;
        case 'not-here':
          await showNotHere(queryClient, meeting);
          break;
      }
    },
  });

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
