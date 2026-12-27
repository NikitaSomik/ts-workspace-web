import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { RegisterPage } from '../auth/register-page';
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
  const queryClient = useQueryClient();

  return (
    <RegisterPage
      wayBack={redirect}
      onSignedIn={() => {
        queryClient.clear();
        router.history.replace(redirect ?? '/');
      }}
      onRegistered={() => {
        void router.navigate({ to: '/sign-in', search: { redirect, notice: 'registered' } });
      }}
    />
  );
}
