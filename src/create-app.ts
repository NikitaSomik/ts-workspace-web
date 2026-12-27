import { QueryCache, QueryClient } from '@tanstack/react-query';
import { createBrowserHistory, createRouter, type RouterHistory } from '@tanstack/react-router';
import { SignedOutError } from './api/errors';
import { profileQuery } from './auth/profile';
import { onSignOutElsewhere } from './auth/sign-out-channel';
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

  const router = createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPreload: 'intent',
    scrollRestoration: true,
  });

  async function endSession(search: { redirect?: string }) {
    await router.navigate({ to: '/sign-in', search });
    queryClient.clear();
  }

  const stop = onSignOutElsewhere(() => {
    void endSession({});
  });

  return { queryClient, router, stop };
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createApp>['router'];
  }
}
