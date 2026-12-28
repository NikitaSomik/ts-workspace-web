import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Card } from '#components/ui/card';
import { Message, Notice } from '../ui/message';
import { NotAnswering } from '../ui/not-answering';
import { PageState } from '../ui/page-state';
import { focusPageTitle, focusPageTitleFrom, PageTitle } from '../ui/page-title';
import type { MemberNews } from './member-news';
import { MemberRow } from './member-row';
import { membersQuery } from './members';
import { useMayManageWorkspace } from './workspaces';

type MembersPageProps = {
  workspaceId: string;
  /** Who is signed in. */
  userId: string;
};

export function MembersPage({ workspaceId, userId }: MembersPageProps) {
  const members = useQuery(membersQuery(workspaceId));
  const mayManage = useMayManageWorkspace(workspaceId);
  const [news, setNews] = useState<MemberNews>();
  const list = useRef<HTMLUListElement>(null);

  function tell(latest: MemberNews | undefined) {
    setNews(latest);
    // Without a list the user has left the page while the answer was on its way.
    if (latest !== undefined && list.current !== null) {
      const question = document.activeElement?.closest('[role="alertdialog"]');
      focusPageTitleFrom(question ?? list.current);
    }
  }

  return (
    <div className="@container flex flex-col gap-4 px-5 py-6">
      <PageTitle>Members</PageTitle>
      {news?.kind === 'done' && <Notice>{news.words}</Notice>}
      {news?.kind === 'refused' && <Message>{news.words}</Message>}
      {members.data !== undefined && (
        <Card className="py-0">
          <ul ref={list}>
            {members.data.map((member) => (
              <MemberRow
                key={member.userId}
                workspaceId={workspaceId}
                member={member}
                whose={member.userId === userId ? 'own' : 'someone-elses'}
                isAlone={members.data.length === 1}
                mayManage={mayManage}
                onNews={tell}
              />
            ))}
          </ul>
        </Card>
      )}
      {members.isPending && (
        <PageState>
          <output>Loading…</output>
        </PageState>
      )}
      {members.isError && (
        <NotAnswering
          isRetrying={members.isFetching}
          onRetry={() => {
            focusPageTitle();
            void members.refetch();
          }}
        />
      )}
    </div>
  );
}
