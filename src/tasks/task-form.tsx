import { useEffect, useRef, useState } from 'react';
import { Button } from '#components/ui/button';
import { useAskBeforeLeaving, type FormAddress } from '../ui/ask-before-leaving';
import { DateField } from '../ui/date-field';
import { useFirstControl } from '../ui/focus';
import { Form } from '../ui/form';
import { TextArea } from '../ui/text-area';
import { TextField } from '../ui/text-field';
import { UNAVAILABLE } from '../ui/words';
import type { Task } from './task';
import type { DetailsOutcome, TaskDetails } from './task-changes';
import { useTaskChange, type ChangedPlace } from './use-task-change';
import { refusalInWords, whyNotDescription, whyNotTitle } from './words';

type TaskFormProps = {
  place: ChangedPlace;
  filledWith: TaskDetails;
  /** A suggested title is selected, so that typing replaces it. */
  titleIs?: 'suggested' | 'own';
  /** What the address of the form is made of. */
  address?: FormAddress;
  submitLabel: string;
  send: (details: TaskDetails) => Promise<DetailsOutcome>;
  onSaved: (task: Task) => void;
  /** An edit can be given up; a new task is only closed. */
  onGivenUp?: () => void;
};

type Errors = Partial<Record<keyof TaskDetails, string | undefined>>;

export function TaskForm({
  place,
  filledWith,
  titleIs = 'own',
  address = 'path',
  submitLabel,
  send,
  onSaved,
  onGivenUp,
}: TaskFormProps) {
  const [initial] = useState(filledWith);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description ?? '');
  const [dueDate, setDueDate] = useState(initial.dueDate ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const titleField = useFirstControl<HTMLInputElement>();
  useEffect(() => {
    if (titleIs === 'suggested') {
      titleField.current?.select();
    }
  }, [titleField, titleIs]);
  const dueField = useRef<HTMLInputElement>(null);
  const saving = useTaskChange(place, send);

  const hasTyped =
    title !== initial.title ||
    description !== (initial.description ?? '') ||
    dueDate !== (initial.dueDate ?? '');
  const typedOrNot = hasTyped ? 'typed' : 'untouched';
  const leaving = useAskBeforeLeaving(saving.isPending ? 'sending' : typedOrNot, address);
  const outcome = saving.data;
  // The page that follows still has to open, and the form is there until it does.
  const isSaved = outcome?.kind === 'changed';

  function submit() {
    if (saving.isPending || isSaved) {
      return;
    }
    const details: TaskDetails = {
      title: title.trim(),
      description: description.trim() || undefined,
      dueDate: dueDate || undefined,
    };
    const found = {
      title: whyNotTitle(details),
      description: whyNotDescription(details),
      dueDate:
        dueField.current?.validity.badInput === true
          ? 'Enter a full date, or clear it.'
          : undefined,
    };
    setErrors(found);
    saving.reset();
    if (Object.values(found).some((reason) => reason !== undefined)) {
      return;
    }
    saving.mutate(details, {
      onSuccess: (answer) => {
        if (answer.kind === 'changed') {
          if (!leaving.letGo()) {
            onSaved(answer.task);
          }
        } else if (answer.kind === 'invalid') {
          setErrors(answer.reasons);
        }
      },
    });
  }

  return (
    <>
      <Form errors={errors} refusal={refusalOf(saving.isError, outcome)} onSubmit={submit}>
        <TextField
          ref={titleField}
          label="Title"
          name="title"
          type="text"
          autoComplete="off"
          value={title}
          onChange={setTitle}
          error={errors.title}
        />
        <TextArea
          label="Description (optional)"
          name="description"
          rows={6}
          value={description}
          onChange={setDescription}
          error={errors.description}
        />
        <DateField
          ref={dueField}
          label="Due date (optional)"
          name="due-date"
          value={dueDate}
          onChange={setDueDate}
          error={errors.dueDate}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving.isPending || isSaved}>
            {submitLabel}
          </Button>
          {onGivenUp !== undefined && (
            <Button variant="outline" disabled={saving.isPending || isSaved} onClick={onGivenUp}>
              Cancel
            </Button>
          )}
        </div>
      </Form>
      {leaving.question}
    </>
  );
}

function refusalOf(hasFailed: boolean, outcome: DetailsOutcome | undefined): string | undefined {
  if (hasFailed) {
    return UNAVAILABLE;
  }
  switch (outcome?.kind) {
    case 'not-allowed':
    case 'changed-meanwhile':
      return refusalInWords(outcome.kind);
    case 'changed':
    case 'invalid':
    case 'not-here':
    case undefined:
      return undefined;
  }
}
