import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useLocation, useNavigate } from '@tanstack/react-router';
import { ResetPasswordPage } from '../auth/reset-password-page';

export const Route = createFileRoute('/reset-password')({ component: ResetPassword });

function ResetPassword() {
  const token = useLocation({ select: (location) => location.hash });
  const { sessionChannel } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return (
    <ResetPasswordPage
      // A newer link opened in the same tab changes only the fragment: the form starts anew, so
      // that a password typed for one account is never set for another.
      key={token}
      token={token}
      onChanged={() => {
        sessionChannel.announce('signed-out');
        queryClient.clear();
        void navigate({ to: '/sign-in', search: { notice: 'password-changed' }, replace: true });
      }}
    />
  );
}
