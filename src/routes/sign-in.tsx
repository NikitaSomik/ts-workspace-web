import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { SIGN_IN_NOTICES, SignInPage, type SignInNotice } from '../auth/sign-in-page';
import { useKnownEmail } from '../auth/known-email';
import { parseWayBack } from '../auth/way-back';

type SignInSearch = { redirect?: string | undefined; notice?: SignInNotice | undefined };

export const Route = createFileRoute('/sign-in')({
  // `redirect` is always named: the router keeps the raw value of a parameter left out here.
  validateSearch: (search: Record<string, unknown>): SignInSearch => ({
    redirect: parseWayBack(search['redirect']),
    notice: SIGN_IN_NOTICES.find((notice) => notice === search['notice']),
  }),
  component: SignIn,
});

function SignIn() {
  const { redirect, notice } = Route.useSearch();
  const router = useRouter();
  const knownEmail = useKnownEmail();
  const { sessionChannel } = Route.useRouteContext();
  const queryClient = useQueryClient();

  return (
    <SignInPage
      knownEmail={knownEmail}
      notice={notice}
      wayBack={redirect}
      onSignedIn={() => {
        sessionChannel.announce('signed-in');
        queryClient.clear();
        router.history.replace(redirect ?? '/');
      }}
    />
  );
}
