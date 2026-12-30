import { useBlocker } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#components/ui/alert-dialog';
import { Button } from '#components/ui/button';

export type FormState = 'untouched' | 'typed' | 'sending';

const WORDS = {
  typed: {
    question: 'Discard what you typed?',
    explanation: 'It isn’t saved yet.',
    stay: 'Keep editing',
    leave: 'Discard',
  },
  sending: {
    question: 'Leave while it’s being saved?',
    explanation: 'It may be saved after you leave.',
    stay: 'Stay',
    leave: 'Leave',
  },
};

type Leaving = {
  question: ReactNode;
  /** For a form that is saved: lets go a user who has been asked, and tells whether one was. */
  letGo: () => boolean;
};

/**
 * What an address must keep for the form to stay: a filter in the search changes nothing for most
 * forms, and what one is about may be written there.
 */
export type FormAddress = 'path' | 'path-and-search';

/** Asks before another page takes the place of a form with something typed in it. */
export function useAskBeforeLeaving(form: FormState, address: FormAddress = 'path'): Leaving {
  const words = WORDS[form === 'sending' ? 'sending' : 'typed'];
  const leaving = useBlocker({
    shouldBlockFn: ({ current, next }) =>
      form !== 'untouched' &&
      (current.pathname !== next.pathname ||
        (address === 'path-and-search' &&
          JSON.stringify(current.search) !== JSON.stringify(next.search))),
    enableBeforeUnload: form !== 'untouched',
    withResolver: true,
  });

  // The way back has moved the address already, and only an answer brings it in line with the
  // page. A form that goes away with the question open must therefore answer it.
  const open = useRef(leaving);
  useEffect(() => {
    open.current = leaving;
  }, [leaving]);
  useEffect(
    () => () => {
      open.current.reset?.();
    },
    [],
  );
  const letGo = useCallback(() => {
    open.current.proceed?.();
    return open.current.status === 'blocked';
  }, []);

  const question = (
    <AlertDialog
      open={leaving.status === 'blocked'}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          leaving.reset?.();
        }
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{words.question}</AlertDialogTitle>
          <AlertDialogDescription>{words.explanation}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={leaving.reset}>
            {words.stay}
          </Button>
          <Button variant="destructive" onClick={leaving.proceed}>
            {words.leave}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { question, letGo };
}
