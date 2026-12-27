import { Link } from '@tanstack/react-router';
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
      </PageState>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-6">
      <PageTitle>Workspaces</PageTitle>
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
