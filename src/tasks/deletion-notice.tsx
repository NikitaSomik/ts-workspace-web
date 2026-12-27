import { useLocation } from '@tanstack/react-router';
import { createContext, use, useState } from 'react';

type Deletion = { title: string; href: string };

const TellDeleted = createContext<((deletion: Deletion) => void) | undefined>(undefined);

/** Where the panel of a task tells the list beside it that the task is deleted. */
export const DeletionNoticeProvider = TellDeleted;

/**
 * The title of the task the panel has just deleted, while the list stays at the address the panel
 * closed to; with the next address the word goes for good.
 */
export function useDeletionNotice() {
  const [deletion, setDeletion] = useState<Deletion>();
  const href = useLocation({ select: (location) => location.href });
  // Coming back to the same address later is not the moment of the deletion any more.
  if (deletion !== undefined && deletion.href !== href) {
    setDeletion(undefined);
  }
  return { deletedTitle: deletion?.title, tellDeleted: setDeletion };
}

export function useTellDeleted(): (deletion: Deletion) => void {
  return use(TellDeleted) ?? throwOutsideTheList();
}

function throwOutsideTheList(): never {
  throw new Error('A task is deleted only from the panel beside its list');
}
