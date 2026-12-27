import { QueryCache, QueryClient } from '@tanstack/react-query';
import { createBrowserHistory, createRouter, type RouterHistory } from '@tanstack/react-router';
import { SignedOutError } from './api/errors';
import { profileQuery } from './auth/profile';
import { openSignOutChannel } from './auth/sign-out-channel';
import { routeTree } from './routeTree.gen';

const RETRIES = 2;

export function createApp({ history = createBrowserHistory() }: { history?: RouterHistory } = {}) {
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        // Without a profile nobody was signed in yet, and the route's guard leads to sign-in.
        const wasSignedIn = queryClient.getQueryData(profileQuery.queryKey) !== undefined;
        if (error instanceof SignedOutError && wasSignedIn) {
          void endSession({ redirect: router.history.location.href });
        }
      },
    }),
    // Offline a request fails like any other, and the screen says so; by default it would wait
    // in silence for the network.
    defaultOptions: {
      mutations: { networkMode: 'always' },
      queries: {
        networkMode: 'always',
        retry: (failures, error) => !(error instanceof SignedOutError) && failures < RETRIES,
      },
    },
  });

  const signOutChannel = openSignOutChannel(() => {
    void endSession({});
  });

  const router = createRouter({
    routeTree,
    history,
    context: { queryClient, signOutChannel },
    defaultPreload: 'intent',
    // How old an answer may be is decided by the query, not by the router's own cache.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  });

  async function endSession(search: { redirect?: string }) {
    // The matches of where the tab is going: a page still opening is not in `router.state` yet.
    const needsSession = router
      .matchRoutes(router.latestLocation)
      .some((match) => match.routeId === '/_signed-in');
    if (needsSession) {
      await router.navigate({ to: '/sign-in', search });
    }
    queryClient.clear();
  }

  return { queryClient, router, stop: signOutChannel.close };
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createApp>['router'];
  }
}
