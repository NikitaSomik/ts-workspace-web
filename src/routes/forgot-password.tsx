import { createFileRoute } from '@tanstack/react-router';
import { ForgotPasswordPage } from '../auth/forgot-password-page';
import { parseWayBack } from '../auth/way-back';

export const Route = createFileRoute('/forgot-password')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: parseWayBack(search['redirect']),
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const { redirect } = Route.useSearch();

  return <ForgotPasswordPage wayBack={redirect} />;
}
