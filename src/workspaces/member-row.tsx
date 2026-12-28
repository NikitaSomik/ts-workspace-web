import { useRef } from 'react';
import { Badge } from '#components/ui/badge';
import { PersonAvatar } from '../ui/person-avatar';
import { LeaveWorkspaceButton } from './leave-workspace-button';
import type { MemberNews } from './member-news';
import { nameOf, type Member } from './members';
import { RemoveMemberButton } from './remove-member-button';
import { RoleField } from './role-field';
import { ROLE_NAMES } from './words';

type MemberRowProps = {
  workspaceId: string;
  member: Member;
  whose: 'own' | 'someone-elses';
  /** Whether nobody else is in the workspace. */
  isAlone: boolean;
  mayManage: boolean;
  /** With the row the news is about, unless it has gone. */
  onNews: (news: MemberNews | undefined, row: Element | null) => void;
};

export function MemberRow({
  workspaceId,
  member,
  whose,
  isAlone,
  mayManage,
  onNews,
}: MemberRowProps) {
  const row = useRef<HTMLLIElement>(null);
  const tell = (news: MemberNews | undefined) => {
    onNews(news, row.current);
  };
  // Kept from when the user managed the workspace, others' emails are not theirs to see any more.
  const showsEmail = mayManage || whose === 'own';
  const isManaged = mayManage && whose === 'someone-elses';

  return (
    <li
      ref={row}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-3 first:border-t-0"
    >
      <PersonAvatar name={member.name} />
      <div className="min-w-0 flex-1 basis-40 wrap-anywhere">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{nameOf(member)}</span>
          {whose === 'own' && <Badge variant="secondary">You</Badge>}
        </div>
        {showsEmail && member.email !== undefined && (
          <div className="text-muted-foreground">{member.email}</div>
        )}
        <div className="text-muted-foreground">
          Joined <time dateTime={member.joinedAt.toISOString()}>{DAY.format(member.joinedAt)}</time>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 @max-[40rem]:basis-full @max-[40rem]:pl-9">
        {isManaged ? (
          <>
            <RoleField workspaceId={workspaceId} member={member} onNews={tell} />
            <RemoveMemberButton workspaceId={workspaceId} member={member} onNews={tell} />
          </>
        ) : (
          <span>{ROLE_NAMES[member.role]}</span>
        )}
        {whose === 'own' && !isAlone && <LeaveWorkspaceButton workspaceId={workspaceId} />}
      </div>
    </li>
  );
}

const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
