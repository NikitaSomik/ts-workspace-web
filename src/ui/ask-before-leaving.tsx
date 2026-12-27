import { AlertDialog } from '@base-ui/react/alert-dialog';
import { useBlocker } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import styles from './ask-before-leaving.module.css';
import { Button } from './button';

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

/** Asks before another page takes the place of a form with something typed in it. */
export function useAskBeforeLeaving(form: FormState): Leaving {
  const words = WORDS[form === 'sending' ? 'sending' : 'typed'];
  const leaving = useBlocker({
    // A filter changes the address too, and the form stays.
    shouldBlockFn: ({ current, next }) =>
      form !== 'untouched' && current.pathname !== next.pathname,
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
    <AlertDialog.Root
      open={leaving.status === 'blocked'}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          leaving.reset?.();
        }
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={styles['backdrop']} />
        <AlertDialog.Popup className={styles['dialog']}>
          <AlertDialog.Title className={styles['title']}>{words.question}</AlertDialog.Title>
          <AlertDialog.Description className={styles['words']}>
            {words.explanation}
          </AlertDialog.Description>
          <div className={styles['answers']}>
            <Button onClick={leaving.reset}>{words.stay}</Button>
            <Button variant="primary" onClick={leaving.proceed}>
              {words.leave}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
  return { question, letGo };
}
