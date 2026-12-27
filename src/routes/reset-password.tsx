import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useLocation, useNavigate } from '@tanstack/react-router';
import { ResetPasswordPage } from '../auth/reset-password-page';

export const Route = createFileRoute('/reset-password')({ component: ResetPassword });

function ResetPassword() {
  const token = useLocation({ select: (location) => location.hash });
  const { signOutChannel } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return (
    <ResetPasswordPage
      token={token}
      onChanged={() => {
        signOutChannel.announce();
        queryClient.clear();
        void navigate({ to: '/sign-in', search: { notice: 'password-changed' }, replace: true });
      }}
    />
  );
}
