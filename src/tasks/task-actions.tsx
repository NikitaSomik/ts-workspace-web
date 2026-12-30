import { useIsMutating } from '@tanstack/react-query';
import type { LinkOptions } from '@tanstack/react-router';
import {
  BanIcon,
  CheckIcon,
  OctagonPauseIcon,
  PencilIcon,
  PlayIcon,
  SendIcon,
  Undo2Icon,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '#components/ui/button';
import { useAskBeforeLeaving } from '../ui/ask-before-leaving';
import { useFirstControl } from '../ui/focus';
import { Form } from '../ui/form';
import { Message } from '../ui/message';
import { TextArea } from '../ui/text-area';
import { UNAVAILABLE } from '../ui/words';
import { DeleteTaskButton } from './delete-task-button';
import type { Task, Transition } from './task';
import {
  moveTask,
  moveTaskWithReason,
  type PlainTransition,
  type TransitionOutcome,
  type TransitionWithReason,
} from './task-changes';
import { taskChangeKey, useTaskChange } from './use-task-change';
import { refusalInWords, whyNotReason } from './words';

const NAMES: Record<Transition, string> = {
  start: 'Start',
  submit_for_review: 'Submit for review',
  complete: 'Complete',
  request_changes: 'Request changes',
  block: 'Block',
  unblock: 'Unblock',
  cancel: 'Cancel task',
};

const ICONS: Record<Transition, ReactNode> = {
  start: <PlayIcon />,
  submit_for_review: <SendIcon />,
  complete: <CheckIcon />,
  request_changes: <Undo2Icon />,
  block: <OctagonPauseIcon />,
  unblock: <PlayIcon />,
  cancel: <BanIcon />,
};

/** The step a task usually takes next stands out; the others lead back or aside, or end it. */
const VARIANTS = {
  start: 'default',
  submit_for_review: 'default',
  complete: 'default',
  request_changes: 'outline',
  block: 'outline',
  unblock: 'default',
  cancel: 'destructive',
} as const satisfies Record<Transition, string>;

type TaskActionsProps = {
  task: Task;
  /** The page beside the task. */
  page: LinkOptions;
  mayWorkOnTasks: boolean;
  mayDeleteTasks: boolean;
  onEdit: () => void;
  /** `actions` hold what was pressed, which goes away with the old status. */
  onMoved: (actions: HTMLElement | null) => void;
};

type Reasons = { reason?: string | undefined };

type Move = { transition: PlainTransition } | { transition: TransitionWithReason; reason: string };

/** What can be done with the task: the transitions the monolith allows it, an edit, deleting. */
export function TaskActions({
  task,
  page,
  mayWorkOnTasks,
  mayDeleteTasks,
  onEdit,
  onMoved,
}: TaskActionsProps) {
  const [asking, setAsking] = useState<TransitionWithReason>();
  const [givenUp, setGivenUp] = useState<TransitionWithReason>();
  const actions = useRef<HTMLDivElement>(null);
  const moving = useTaskChange({ workspaceId: task.workspaceId, taskId: task.id }, (move: Move) =>
    'reason' in move
      ? moveTaskWithReason(task.id, move.transition, move.reason)
      : moveTask(task.id, move.transition),
  );
  const isChanging = useIsMutating({ mutationKey: taskChangeKey(task.id) }) > 0;
  const outcome = moving.data;
  const [isDeletionRefused, setIsDeletionRefused] = useState(false);

  function send(move: Move, onAnswer?: (answer: TransitionOutcome) => void) {
    if (moving.isPending) {
      return;
    }
    moving.mutate(move, {
      onSuccess: (answer) => {
        onAnswer?.(answer);
        if (answer.kind === 'invalid') {
          return;
        }
        onMoved(actions.current);
        setAsking(undefined);
        setGivenUp(undefined);
      },
    });
  }

  return (
    <div ref={actions} className="flex flex-col gap-3 empty:hidden">
      {asking === undefined && <Refusal hasFailed={moving.isError} outcome={outcome} />}
      {isDeletionRefused && <Message>You can no longer delete tasks in this workspace.</Message>}
      {asking !== undefined && (
        <ReasonForm
          key={asking}
          transition={asking}
          isSending={moving.isPending}
          refusal={moving.isError ? UNAVAILABLE : undefined}
          onSend={(reason, onAnswer) => {
            send({ transition: asking, reason }, onAnswer);
          }}
          onClose={() => {
            moving.reset();
            setGivenUp(asking);
            setAsking(undefined);
          }}
        />
      )}
      {asking === undefined && (mayWorkOnTasks || mayDeleteTasks) && (
        <div className="flex flex-wrap gap-2">
          {mayWorkOnTasks &&
            task.transitions.map((transition) => (
              <Button
                key={transition}
                // The form for a reason goes away, and the focus returns to what has opened it.
                {...(transition === givenUp && { ref: takeFocus })}
                variant={VARIANTS[transition]}
                disabled={moving.isPending}
                onClick={() => {
                  if (transition === 'block' || transition === 'cancel') {
                    moving.reset();
                    setAsking(transition);
                  } else {
                    send({ transition });
                  }
                }}
              >
                {ICONS[transition]}
                {NAMES[transition]}
              </Button>
            ))}
          {/* A change still on its way is explained here when it is refused. */}
          {mayWorkOnTasks && (
            <Button variant="outline" disabled={isChanging} onClick={onEdit}>
              <PencilIcon />
              Edit
            </Button>
          )}
          {mayDeleteTasks && (
            <DeleteTaskButton
              task={task}
              page={page}
              disabled={isChanging}
              onRefused={() => {
                setIsDeletionRefused(true);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function takeFocus(button: HTMLElement | null) {
  button?.focus({ preventScroll: true });
}

type RefusalProps = { hasFailed: boolean; outcome: TransitionOutcome | undefined };

function Refusal({ hasFailed, outcome }: RefusalProps) {
  if (hasFailed) {
    return <Message>{UNAVAILABLE}</Message>;
  }
  switch (outcome?.kind) {
    case 'changed-meanwhile':
    case 'not-allowed':
      return <Message>{refusalInWords(outcome.kind)}</Message>;
    case 'changed':
    case 'invalid':
    case 'not-here':
    case undefined:
      return null;
  }
}

const REASON_FORMS = {
  block: {
    label: 'What is it waiting for?',
    send: 'Block',
    close: 'Don’t block',
    sendVariant: 'default',
  },
  cancel: {
    label: 'Why is it cancelled?',
    send: 'Cancel task',
    close: 'Keep task',
    sendVariant: 'destructive',
  },
} as const;

type ReasonFormProps = {
  transition: TransitionWithReason;
  isSending: boolean;
  refusal: string | undefined;
  onSend: (reason: string, onAnswer: (answer: TransitionOutcome) => void) => void;
  onClose: () => void;
};

function ReasonForm({ transition, isSending, refusal, onSend, onClose }: ReasonFormProps) {
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Reasons>({});
  const field = useFirstControl<HTMLTextAreaElement>();
  const words = REASON_FORMS[transition];
  const typedOrNot = reason === '' ? 'untouched' : 'typed';
  const leaving = useAskBeforeLeaving(isSending ? 'sending' : typedOrNot);

  return (
    <>
      <Form
        errors={errors}
        refusal={refusal}
        onSubmit={() => {
          const found = whyNotReason(reason.trim());
          setErrors({ reason: found });
          if (found === undefined) {
            onSend(reason.trim(), (answer) => {
              if (answer.kind === 'invalid') {
                setErrors(answer.reasons);
              } else if (answer.kind === 'changed') {
                leaving.letGo();
              }
            });
          }
        }}
      >
        {transition === 'cancel' && <p>A cancelled task can’t be brought back.</p>}
        <TextArea
          ref={field}
          label={words.label}
          name="reason"
          rows={3}
          required
          value={reason}
          onChange={setReason}
          error={errors.reason}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant={words.sendVariant} disabled={isSending}>
            {words.send}
          </Button>
          <Button variant="outline" disabled={isSending} onClick={onClose}>
            {words.close}
          </Button>
        </div>
      </Form>
      {leaving.question}
    </>
  );
}
