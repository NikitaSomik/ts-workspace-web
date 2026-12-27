import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet, useRouter } from '@tanstack/react-router';
import type { SignOutChannel } from '../auth/sign-out-channel';
import { Button } from '../ui/button';
import { Message } from '../ui/message';
import { WholePageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  signOutChannel: SignOutChannel;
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
      <Message>
        <span>Workspace isn’t answering.</span>
        <Button
          onClick={() => {
            void router.invalidate();
          }}
        >
          Try again
        </Button>
      </Message>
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
