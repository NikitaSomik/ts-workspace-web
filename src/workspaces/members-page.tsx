import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { buttonVariants } from '#components/ui/button';
import { Card } from '#components/ui/card';
import { InvitationsSection } from '../invitations/invitations-section';
import { INVITE_LINK_ID } from '../invitations/invite-link';
import { NotAnswering } from '../ui/not-answering';
import { PageState } from '../ui/page-state';
import { focusPageTitle, focusPageTitleFrom, PageTitle } from '../ui/page-title';
import { NewsLine, type News } from '../ui/news';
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
  const [news, setNews] = useState<News>();
  const list = useRef<HTMLUListElement>(null);

  function tell(latest: News | undefined, row: Element | null) {
    setNews(latest);
    // Without a list the user has left the page while the answer was on its way.
    if (latest !== undefined && list.current !== null) {
      focusPageTitleFrom(row);
    }
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Members</PageTitle>
        {mayManage && (
          <Link
            id={INVITE_LINK_ID}
            to="/workspaces/$workspaceId/members/invite"
            params={{ workspaceId }}
            resetScroll={false}
            className={buttonVariants()}
          >
            <PlusIcon />
            Invite people
          </Link>
        )}
      </div>
      <NewsLine news={news} />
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
      {mayManage && <InvitationsSection workspaceId={workspaceId} onNoLongerManaging={tell} />}
    </div>
  );
}
