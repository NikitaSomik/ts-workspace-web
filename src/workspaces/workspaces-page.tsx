import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { buttonVariants } from '#components/ui/button';
import { Card } from '#components/ui/card';
import { PageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';
import type { Workspace } from './workspaces';

export function WorkspacesPage({ workspaces }: { workspaces: Workspace[] }) {
  if (workspaces.length === 0) {
    return (
      <PageState>
        <PageTitle>Workspaces</PageTitle>
        <p>You’re not in a workspace yet.</p>
        <NewWorkspaceLink />
      </PageState>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>Workspaces</PageTitle>
        <NewWorkspaceLink />
      </div>
      <Card className="py-0">
        <ul>
          {workspaces.map(({ id, name }) => (
            <li key={id} className="border-t first:border-t-0">
              <Link
                to="/workspaces/$workspaceId/tasks"
                params={{ workspaceId: id }}
                className="block px-4 py-3 wrap-anywhere outline-offset-[-2px]! hover:bg-muted"
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function NewWorkspaceLink() {
  return (
    <Link to="/workspaces/new" className={buttonVariants()}>
      <PlusIcon />
      New workspace
    </Link>
  );
}
