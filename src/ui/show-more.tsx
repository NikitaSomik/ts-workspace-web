import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, type RefObject } from 'react';
import { Button } from '#components/ui/button';
import { moveFocus } from './focus';
import { NotAnswering } from './not-answering';

type ShowMoreProps = {
  pages: Pick<
    UseInfiniteQueryResult,
    'fetchNextPage' | 'hasNextPage' | 'isFetchNextPageError' | 'isFetchingNextPage'
  >;
  list: RefObject<HTMLUListElement | null>;
  /** How many items the list shows. */
  shown: number;
};

/** The next page of a list, on demand. */
export function ShowMore({ pages, list, shown }: ShowMoreProps) {
  const pressed = useRef<{ button: Element | null; shown: number }>(undefined);

  // The button moves down or goes away, so the keyboard goes on from the first item it added.
  useEffect(() => {
    if (pressed.current === undefined || shown <= pressed.current.shown) {
      return;
    }
    const { button, shown: shownBefore } = pressed.current;
    pressed.current = undefined;
    const added = list.current?.children[shownBefore];
    const target = added?.querySelector<HTMLElement>('a, button') ?? added;
    if (target instanceof HTMLElement) {
      moveFocus({ to: target, from: button });
    }
  }, [list, shown]);

  const showMore = async () => {
    pressed.current = { button: document.activeElement, shown };
    const { isFetchNextPageError } = await pages.fetchNextPage();
    if (isFetchNextPageError) {
      pressed.current = undefined;
    }
  };

  if (pages.isFetchNextPageError) {
    return (
      <div className="border-t p-3">
        <NotAnswering onRetry={() => void showMore()} />
      </div>
    );
  }
  if (!pages.hasNextPage) {
    return null;
  }
  return (
    <div className="border-t px-4 py-3">
      <Button variant="outline" disabled={pages.isFetchingNextPage} onClick={() => void showMore()}>
        {pages.isFetchingNextPage ? 'Loading…' : 'Show more'}
      </Button>
    </div>
  );
}
