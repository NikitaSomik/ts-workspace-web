import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet, useRouter } from '@tanstack/react-router';
import type { SessionChannel } from '../auth/session-channel';
import { NotAnswering } from '../ui/not-answering';
import { WholePageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  sessionChannel: SessionChannel;
}>()({
  component: Outlet,
  errorComponent: Failure,
  notFoundComponent: NotFound,
});

function Failure() {
  const router = useRouter();

  return (
    <WholePageState>
      <PageTitle>This page didn’t open</PageTitle>
      <NotAnswering
        onRetry={() => {
          void router.invalidate();
        }}
      />
    </WholePageState>
  );
}

function NotFound() {
  return (
    <WholePageState>
      <PageTitle>There’s no page here</PageTitle>
      <p>The link may be old or cut short.</p>
      <Link to="/">Go to your workspaces</Link>
    </WholePageState>
  );
}
