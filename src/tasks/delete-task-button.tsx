import type { LinkOptions } from '@tanstack/react-router';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '#components/ui/button';
import { Question } from '../ui/question';
import { UNAVAILABLE } from '../ui/words';
import type { Task } from './task';
import { useTaskDeletion } from './task-deletion';

type DeleteTaskButtonProps = {
  task: Task;
  /** The page beside the task, which is left when it is deleted. */
  page: LinkOptions;
  disabled: boolean;
  /** The user may no longer delete tasks: the panel explains it, as the button goes. */
  onRefused: () => void;
};

/** Asks before the task is deleted. The question stays until the answer. */
export function DeleteTaskButton({ task, page, disabled, onRefused }: DeleteTaskButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const deletion = useTaskDeletion(task, {
    page,
    onRefused: () => {
      setIsAsking(false);
      onRefused();
    },
  });

  return (
    <>
      <Button
        variant="outline"
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => {
          setIsAsking(true);
        }}
      >
        <Trash2Icon />
        Delete
      </Button>
      <Question
        isOpen={isAsking}
        title="Delete this task?"
        yes="Delete task"
        no="Keep task"
        tone="losing"
        isSending={deletion.isPending}
        refusal={deletion.isError ? UNAVAILABLE : undefined}
        onYes={() => {
          deletion.mutate();
        }}
        onNo={() => {
          deletion.reset();
          setIsAsking(false);
        }}
      >
        “{task.title}” can’t be brought back. If it’s no longer needed, cancel it instead.
      </Question>
    </>
  );
}
