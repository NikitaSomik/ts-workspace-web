import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_signed-in/workspaces/$workspaceId/')({
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/workspaces/$workspaceId/tasks', params, replace: true });
  },
});
