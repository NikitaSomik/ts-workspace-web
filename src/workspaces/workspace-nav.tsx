import { Link } from '@tanstack/react-router';
import { CircleUserIcon, ListTodoIcon, UsersIcon, VideoIcon } from 'lucide-react';

const LINK =
  'flex h-9 items-center gap-2 rounded-xl px-2 hover:bg-accent pointer-coarse:h-11 aria-[current]:bg-accent aria-[current]:font-semibold max-md:h-11 max-md:min-w-0 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:px-1 max-md:text-xs';

type WorkspaceNavProps = { workspaceId: string; showsOwnTasks: boolean };

export function WorkspaceNav({ workspaceId, showsOwnTasks }: WorkspaceNavProps) {
  const params = { workspaceId };

  return (
    <nav
      aria-label="Workspace"
      className="mt-4 flex flex-col gap-0.5 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:mt-0 max-md:flex-row max-md:border-t max-md:bg-sidebar max-md:p-1"
    >
      <Link
        to="/workspaces/$workspaceId/tasks"
        params={params}
        search={{ assignee: 'me' }}
        className={LINK}
      >
        <CircleUserIcon className="size-4" />
        My tasks
      </Link>
      <Link
        to="/workspaces/$workspaceId/tasks"
        params={params}
        // Any filter but "mine" is still a look at all the tasks.
        activeOptions={{ exact: showsOwnTasks }}
        className={LINK}
      >
        <ListTodoIcon className="size-4" />
        Tasks
      </Link>
      <Link to="/workspaces/$workspaceId/meetings" params={params} className={LINK}>
        <VideoIcon className="size-4" />
        Meetings
      </Link>
      <Link to="/workspaces/$workspaceId/members" params={params} className={LINK}>
        <UsersIcon className="size-4" />
        Members
      </Link>
    </nav>
  );
}
