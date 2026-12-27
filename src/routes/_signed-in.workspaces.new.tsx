import { createFileRoute } from '@tanstack/react-router';
import { NewWorkspacePage } from '../workspaces/new-workspace-page';

export const Route = createFileRoute('/_signed-in/workspaces/new')({
  component: NewWorkspacePage,
});
