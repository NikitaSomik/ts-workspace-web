import { createFileRoute } from '@tanstack/react-router';
import { PageState } from '../ui/page-state';

export const Route = createFileRoute('/_signed-in/')({ component: Workspaces });

function Workspaces() {
  return (
    <PageState>
      <h1>Workspaces</h1>
      <p>Your workspaces will be listed here.</p>
    </PageState>
  );
}
