import { Link } from '@tanstack/react-router';
import styles from './workspace-nav.module.css';

type WorkspaceNavProps = { workspaceId: string; showsOwnTasks: boolean };

export function WorkspaceNav({ workspaceId, showsOwnTasks }: WorkspaceNavProps) {
  const params = { workspaceId };

  return (
    <nav aria-label="Workspace" className={styles['nav']}>
      <Link
        to="/workspaces/$workspaceId/tasks"
        params={params}
        search={{ assignee: 'me' }}
        className={styles['link']}
      >
        My tasks
      </Link>
      <Link
        to="/workspaces/$workspaceId/tasks"
        params={params}
        // Any filter but "mine" is still a look at all the tasks.
        activeOptions={{ exact: showsOwnTasks }}
        className={styles['link']}
      >
        Tasks
      </Link>
    </nav>
  );
}
