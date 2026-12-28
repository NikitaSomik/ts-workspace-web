import { hashKey, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { createBrowserHistory, createRouter, type RouterHistory } from '@tanstack/react-router';
import { SignedOutError } from './api/errors';
import { profileQuery } from './auth/profile';
import { openSessionChannel } from './auth/session-channel';
import { routeTree } from './routeTree.gen';

const RETRIES = 2;

export function createApp({ history = createBrowserHistory() }: { history?: RouterHistory } = {}) {
  let lastUserId: string | undefined;

  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onSuccess: (_, query) => {
        if (query.queryHash === hashKey(profileQuery.queryKey)) {
          forgetPreviousUser();
        }
      },
      onError: leaveWhenSignedOut,
    }),
    mutationCache: new MutationCache({ onError: leaveWhenSignedOut }),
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

  function leaveWhenSignedOut(error: Error) {
    // Without a profile nobody was signed in yet, and the route's guard leads to sign-in.
    const wasSignedIn = queryClient.getQueryData(profileQuery.queryKey) !== undefined;
    if (error instanceof SignedOutError && wasSignedIn) {
      void endSession({ redirect: router.history.location.href });
    }
  }

  /** The tabs share one session, so another user may have signed in elsewhere. */
  function forgetPreviousUser() {
    const userId = queryClient.getQueryData(profileQuery.queryKey)?.id;
    if (lastUserId !== undefined && lastUserId !== userId) {
      void queryClient.resetQueries({
        predicate: (query) => query.queryHash !== hashKey(profileQuery.queryKey),
      });
    }
    lastUserId = userId;
  }

  async function askWhoIsSignedIn() {
    // A first answer still on its way may be the previous user's, and asking again would only
    // join that request.
    await queryClient
      .getQueryCache()
      .find({ queryKey: profileQuery.queryKey })
      ?.promise?.catch(() => undefined);
    await queryClient.invalidateQueries({ queryKey: profileQuery.queryKey });
    await reloadInvitation();
  }

  /** The one page for signed-in and signed-out alike: it says who it is shown to. */
  async function reloadInvitation() {
    if (router.state.matches.some((match) => match.routeId === '/invitation')) {
      await router.invalidate();
    }
  }

  const sessionChannel = openSessionChannel({
    'signed-out': () => {
      void endSession({});
    },
    'signed-in': () => {
      void askWhoIsSignedIn();
    },
  });

  const router = createRouter({
    routeTree,
    history,
    context: { queryClient, sessionChannel },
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
      await router.navigate({ to: '/sign-in', search, ignoreBlocker: true });
    }
    queryClient.clear();
    await reloadInvitation();
  }

  return { queryClient, router, stop: sessionChannel.close };
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createApp>['router'];
  }
}
