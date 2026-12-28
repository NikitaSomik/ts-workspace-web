import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { RegisterPage } from '../auth/register-page';
import { useKnownEmail } from '../auth/known-email';
import { parseWayBack } from '../auth/way-back';

export const Route = createFileRoute('/register')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: parseWayBack(search['redirect']),
  }),
  component: Register,
});

function Register() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
  const knownEmail = useKnownEmail();
  const { sessionChannel } = Route.useRouteContext();
  const queryClient = useQueryClient();

  return (
    <RegisterPage
      knownEmail={knownEmail}
      wayBack={redirect}
      onSignedIn={() => {
        sessionChannel.announce('signed-in');
        queryClient.clear();
        router.history.replace(redirect ?? '/');
      }}
      onRegistered={(email) => {
        void router.navigate({
          to: '/sign-in',
          search: { redirect, notice: 'registered' },
          state: { email },
        });
      }}
    />
  );
}
