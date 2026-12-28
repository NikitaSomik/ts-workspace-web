import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Badge } from '#components/ui/badge';
import { Card } from '#components/ui/card';
import { moveFocus } from './focus';
import { NotAnswering } from './not-answering';
import { ShowMore } from './show-more';

type ListGroupProps = {
  title: string;
  icon?: ReactNode;
  list: UseInfiniteQueryResult<{ total: number }>;
  /** How many of them are shown. */
  shown: number;
  /** The rows, each a list item. */
  children: ReactNode;
};

/** A titled part of a page's list; nothing until it is loaded, and nothing when it is empty. */
export function ListGroup({ title, icon, list, shown, children }: ListGroupProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useRef<HTMLUListElement>(null);
  const [isAskedAgain, setIsAskedAgain] = useState(false);

  // "Try again" goes away with the failure, and the keyboard goes on from what came instead.
  const isAnsweredAgain = isAskedAgain && list.data !== undefined;
  useEffect(() => {
    if (!isAnsweredAgain) {
      return;
    }
    const next = heading.current ?? document.querySelector('h1');
    if (next !== null) {
      moveFocus({ to: next, from: null });
    }
  }, [isAnsweredAgain]);

  if ((list.isPending && !isAskedAgain) || list.data?.total === 0) {
    return null;
  }

  return (
    <section aria-labelledby={headingId}>
      <Card className="gap-0 py-0">
        <div className="flex items-center gap-2 px-4 py-3">
          {icon}
          <h2 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
            {title}
          </h2>
          {list.data !== undefined && <Badge variant="secondary">{list.data.total}</Badge>}
        </div>
        {list.data === undefined ? (
          <div className="border-t p-3">
            <NotAnswering
              isRetrying={list.isPending}
              onRetry={() => {
                setIsAskedAgain(true);
                void list.refetch();
              }}
            />
          </div>
        ) : (
          <>
            <ul ref={rows}>{children}</ul>
            <ShowMore pages={list} list={rows} shown={shown} />
          </>
        )}
      </Card>
    </section>
  );
}
