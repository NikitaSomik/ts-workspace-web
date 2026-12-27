import { Link } from '@tanstack/react-router';
import { PageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';
import type { Workspace } from './workspaces';
import styles from './workspaces-page.module.css';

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
    <div className={styles['page']}>
      <PageTitle>Workspaces</PageTitle>
      <ul className={styles['list']}>
        {workspaces.map(({ id, name }) => (
          <li key={id}>
            <Link
              to="/workspaces/$workspaceId/tasks"
              params={{ workspaceId: id }}
              className={styles['workspace']}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
