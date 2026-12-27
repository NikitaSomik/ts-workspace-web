import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useParams,
  useSearch,
} from '@tanstack/react-router';
import { SignedOutError } from '../api/errors';
import { profileQuery, type User } from '../auth/profile';
import { ProfileMenu } from '../auth/profile-menu';
import { signOut } from '../auth/session';
import { Loading } from '../ui/loading';
import { Message } from '../ui/message';
import { WorkspaceMenu } from '../workspaces/workspace-menu';
import { WorkspaceNav } from '../workspaces/workspace-nav';
import { workspacesQuery } from '../workspaces/workspaces';
import styles from './_signed-in.module.css';

export const Route = createFileRoute('/_signed-in')({
  beforeLoad: async ({ context, location }) => {
    try {
      await context.queryClient.ensureQueryData(profileQuery);
    } catch (error) {
      if (error instanceof SignedOutError) {
        throw redirect({ to: '/sign-in', search: { redirect: location.href }, replace: true });
      }
      throw error;
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workspacesQuery),
  pendingComponent: Loading,
  component: SignedIn,
});

/** Another user starts anew: nothing typed or said for the previous one is left. */
function SignedIn() {
  const { data: user } = useSuspenseQuery(profileQuery);
  return <Workplace key={user.id} user={user} />;
}

function Workplace({ user }: { user: User }) {
  const { sessionChannel } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: workspaces } = useSuspenseQuery(workspacesQuery);
  const { workspaceId } = useParams({ strict: false });
  const { assignee } = useSearch({ strict: false });
  const workspace = workspaces.find(({ id }) => id === workspaceId);
  const leaving = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      sessionChannel.announce('signed-out');
      await navigate({ to: '/sign-in', ignoreBlocker: true });
      queryClient.clear();
    },
  });

  return (
    <div className={styles['app']}>
      <header className={styles['side']}>
        {workspace === undefined ? (
          <div className={styles['brand']}>Workspace</div>
        ) : (
          <div className={styles['place']}>
            <WorkspaceMenu current={workspace} workspaces={workspaces} />
            <WorkspaceNav workspaceId={workspace.id} showsOwnTasks={assignee === 'me'} />
          </div>
        )}
        <ProfileMenu
          user={user}
          onSignOut={() => {
            leaving.mutate();
          }}
        />
      </header>
      <main className={styles['work']}>
        {leaving.isError && (
          <Message>You’re still signed in: Workspace isn’t answering. Try again.</Message>
        )}
        <Outlet />
      </main>
    </div>
  );
}
