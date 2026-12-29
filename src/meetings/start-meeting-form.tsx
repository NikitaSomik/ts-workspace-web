import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { useAskBeforeLeaving } from '../ui/ask-before-leaving';
import { CheckboxField } from '../ui/checkbox-field';
import { useFirstControl } from '../ui/focus';
import { Form } from '../ui/form';
import { SelectField } from '../ui/select-field';
import { TextField } from '../ui/text-field';
import { UNAVAILABLE } from '../ui/words';
import { workspacesQuery } from '../workspaces/workspaces';
import type { Meeting, MeetingLanguage } from './meeting';
import { startMeeting, type NewMeeting, type StartingOutcome } from './meeting-changes';
import { meetingQuery, workspaceMeetingsKey } from './meeting-list';
import { LANGUAGE_NAMES, whyNotName } from './words';

type LanguageChoice = MeetingLanguage | 'detected';

const LANGUAGES: { value: LanguageChoice; label: string }[] = [
  { value: 'detected', label: 'Detect it' },
  { value: 'en', label: LANGUAGE_NAMES.en },
  { value: 'de', label: LANGUAGE_NAMES.de },
  { value: 'uk', label: LANGUAGE_NAMES.uk },
];

type StartMeetingFormProps = { workspaceId: string; onStarted: (meeting: Meeting) => void };

export function StartMeetingForm({ workspaceId, onStarted }: StartMeetingFormProps) {
  const [name, setName] = useState('');
  const [isRecorded, setIsRecorded] = useState(false);
  const [language, setLanguage] = useState<LanguageChoice>('detected');
  const [errors, setErrors] = useState<{ name?: string | undefined }>({});
  const nameField = useFirstControl<HTMLInputElement>();
  const starting = useStartingMeeting(workspaceId);

  const typedOrNot = name.trim() === '' ? 'untouched' : 'typed';
  const leaving = useAskBeforeLeaving(starting.isPending ? 'sending' : typedOrNot);
  // The page that follows still has to open, and the form is there until it does.
  const isSent = starting.isPending || starting.data?.kind === 'started';

  function submit() {
    if (isSent) {
      return;
    }
    const meeting: NewMeeting = {
      name: name.trim() || undefined,
      recording: isRecorded
        ? { language: language === 'detected' ? undefined : language }
        : undefined,
    };
    const found = { name: whyNotName(name.trim()) };
    setErrors(found);
    starting.reset();
    if (found.name !== undefined) {
      return;
    }
    starting.mutate(meeting, {
      onSuccess: (outcome) => {
        if (outcome.kind === 'started') {
          if (!leaving.letGo()) {
            onStarted(outcome.meeting);
          }
        } else if (outcome.kind === 'invalid') {
          setErrors({ name: outcome.name });
        }
      },
    });
  }

  return (
    <>
      <Form errors={errors} refusal={refusalOf(starting.isError, starting.data)} onSubmit={submit}>
        <TextField
          ref={nameField}
          label="Name (optional)"
          name="name"
          type="text"
          autoComplete="off"
          value={name}
          onChange={setName}
          hint="What it’s about, so that your team finds it later."
          isRequired={false}
          isReadOnly={isSent}
          error={errors.name}
        />
        <CheckboxField
          label="Record it for a transcript"
          name="recorded"
          isChecked={isRecorded}
          onChange={setIsRecorded}
          hint="Only sound is recorded. Everyone is told before they join."
          isReadOnly={isSent}
        />
        {isRecorded && (
          <SelectField
            label="Language spoken"
            name="language"
            options={LANGUAGES}
            value={language}
            onChange={setLanguage}
            hint="Naming it makes the transcript better."
            isDisabled={isSent}
          />
        )}
        <Button type="submit" className="self-start" disabled={isSent}>
          Start meeting
        </Button>
      </Form>
      {leaving.question}
    </>
  );
}

function useStartingMeeting(workspaceId: string) {
  const queryClient = useQueryClient();
  const askForWorkspaces = () =>
    queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });

  return useMutation({
    mutationFn: (meeting: NewMeeting) => startMeeting(workspaceId, meeting),
    onSuccess: async (outcome) => {
      switch (outcome.kind) {
        case 'started':
          queryClient.setQueryData(meetingQuery(outcome.meeting.id).queryKey, outcome.meeting);
          void queryClient.invalidateQueries({ queryKey: workspaceMeetingsKey(workspaceId) });
          break;
        case 'not-allowed':
        case 'not-here':
          // The page says that the workspace is out of reach once the list of them does.
          await askForWorkspaces();
          break;
        case 'invalid':
          break;
      }
    },
  });
}

function refusalOf(hasFailed: boolean, outcome: StartingOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'not-allowed':
      return 'You can no longer start meetings in this workspace.';
    case 'not-here':
      return UNAVAILABLE;
    case 'started':
    case 'invalid':
    case undefined:
      return undefined;
  }
}
