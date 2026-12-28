import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#components/ui/alert-dialog';
import { Button } from '#components/ui/button';
import { Message } from './message';

type QuestionProps = {
  isOpen: boolean;
  title: string;
  /** What follows from "yes". */
  children: ReactNode;
  yes: string;
  no: string;
  /** Whether "yes" takes something away from someone. */
  tone: 'losing' | 'neutral';
  isSending: boolean;
  /** Why "yes" has not worked; the question stays, to be answered again. */
  refusal: string | undefined;
  onYes: () => void;
  onNo: () => void;
};

/** Asks before a change is sent. While it is, the question can be neither answered nor given up. */
export function Question({
  isOpen,
  title,
  children,
  yes,
  no,
  tone,
  isSending,
  refusal,
  onYes,
  onNo,
}: QuestionProps) {
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(opens) => {
        if (!opens && !isSending) {
          onNo();
        }
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="max-w-full wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription className="max-w-full wrap-anywhere">
            {children}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {refusal !== undefined && <Message>{refusal}</Message>}
        <AlertDialogFooter>
          <Button variant="outline" disabled={isSending} onClick={onNo}>
            {no}
          </Button>
          <Button
            variant={tone === 'losing' ? 'destructive' : 'default'}
            disabled={isSending}
            onClick={onYes}
          >
            {yes}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
