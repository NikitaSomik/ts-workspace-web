import { useInfiniteQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { Badge } from '#components/ui/badge';
import { Card } from '#components/ui/card';
import { moveFocus } from '../ui/focus';
import { NewsLine, type News } from '../ui/news';
import { NotAnswering } from '../ui/not-answering';
import { ShowMore } from '../ui/show-more';
import { invitationsQuery } from './invitation-list';
import { InvitationRow } from './invitation-row';

type InvitationsSectionProps = {
  workspaceId: string;
  /** The section goes with the right to it, so the page tells why. */
  onNoLongerManaging: (news: News, row: Element | null) => void;
};

/** Who is invited to the workspace and has not joined it, for those who manage it. */
export function InvitationsSection({ workspaceId, onNoLongerManaging }: InvitationsSectionProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [news, setNews] = useState<News>();
  const invitations = useInfiniteQuery(invitationsQuery(workspaceId));
  const { data } = invitations;

  return (
    <section aria-labelledby={headingId} className="mt-4 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 ref={heading} id={headingId} tabIndex={-1} className="font-semibold outline-none">
          Invitations
        </h2>
        {data !== undefined && data.total > 0 && <Badge variant="secondary">{data.total}</Badge>}
      </div>
      <NewsLine news={news} />
      {data?.total === 0 && <p className="text-muted-foreground">Nobody is invited right now.</p>}
      {data !== undefined && data.total > 0 && (
        <Card className="gap-0 py-0">
          <ul ref={list}>
            {data.invitations.map((invitation) => (
              <InvitationRow
                key={invitation.id}
                workspaceId={workspaceId}
                invitation={invitation}
                onNews={(latest, row) => {
                  setNews(latest);
                  if (latest !== undefined && heading.current !== null) {
                    moveFocus({ to: heading.current, from: row });
                  }
                }}
                onNoLongerManaging={onNoLongerManaging}
              />
            ))}
          </ul>
          <ShowMore pages={invitations} list={list} shown={data.invitations.length} />
        </Card>
      )}
      {invitations.isPending && <output>Loading…</output>}
      {invitations.isError && !invitations.isFetchNextPageError && (
        <NotAnswering
          isRetrying={invitations.isFetching}
          onRetry={() => {
            heading.current?.focus({ preventScroll: true });
            void invitations.refetch();
          }}
        />
      )}
    </section>
  );
}
