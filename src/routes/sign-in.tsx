import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { SignInPage } from '../auth/sign-in-page';
import { parseWayBack } from '../auth/way-back';

export const Route = createFileRoute('/sign-in')({
  // `redirect` is always named: the router keeps the raw value of a parameter left out here.
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: parseWayBack(search['redirect']),
  }),
  component: SignIn,
});

function SignIn() {
  const { redirect = '/' } = Route.useSearch();
  const router = useRouter();
  const queryClient = useQueryClient();

  return (
    <SignInPage
      onSignedIn={() => {
        queryClient.clear();
        router.history.replace(redirect);
      }}
    />
  );
}
