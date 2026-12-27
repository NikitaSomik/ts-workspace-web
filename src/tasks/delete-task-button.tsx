import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '#components/ui/alert-dialog';
import { Button } from '#components/ui/button';
import { Message } from '../ui/message';
import { UNAVAILABLE } from '../ui/words';
import type { Task } from './task';
import { useTaskDeletion } from './task-deletion';

type DeleteTaskButtonProps = {
  task: Task;
  disabled: boolean;
  /** The user may no longer delete tasks: the panel explains it, as the button goes. */
  onRefused: () => void;
};

/** Asks before the task is deleted. The question stays until the answer. */
export function DeleteTaskButton({ task, disabled, onRefused }: DeleteTaskButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const deletion = useTaskDeletion(task, {
    onRefused: () => {
      setIsAsking(false);
      onRefused();
    },
  });

  function deleteTask() {
    if (deletion.isPending) {
      return;
    }
    deletion.mutate();
  }

  return (
    <AlertDialog
      open={isAsking}
      onOpenChange={(isOpen) => {
        if (deletion.isPending) {
          return;
        }
        deletion.reset();
        setIsAsking(isOpen);
      }}
    >
      <AlertDialogTrigger
        render={
          <Button variant="outline" disabled={disabled}>
            <Trash2Icon />
            Delete
          </Button>
        }
      />
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this task?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            “{task.title}” can’t be brought back. If it’s no longer needed, cancel it instead.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {deletion.isError && <Message>{UNAVAILABLE}</Message>}
        <AlertDialogFooter>
          <Button
            variant="outline"
            disabled={deletion.isPending}
            onClick={() => {
              deletion.reset();
              setIsAsking(false);
            }}
          >
            Keep task
          </Button>
          <Button variant="destructive" disabled={deletion.isPending} onClick={deleteTask}>
            Delete task
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
