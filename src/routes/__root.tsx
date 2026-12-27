import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Link, Outlet, useRouter } from '@tanstack/react-router';
import { Button } from '../ui/button';
import { Message } from '../ui/message';
import { WholePageState } from '../ui/page-state';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Outlet,
  errorComponent: Failure,
  notFoundComponent: NotFound,
});

function Failure() {
  const router = useRouter();

  return (
    <WholePageState>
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
      <h1>There’s no page here</h1>
      <p>The link may be old or cut short.</p>
      <Link to="/">Go to your workspaces</Link>
    </WholePageState>
  );
}
