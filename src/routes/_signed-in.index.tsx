import { createFileRoute } from '@tanstack/react-router';
import { PageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';

export const Route = createFileRoute('/_signed-in/')({ component: Workspaces });

function Workspaces() {
  return (
    <PageState>
      <PageTitle>Workspaces</PageTitle>
      <p>Your workspaces will be listed here.</p>
    </PageState>
  );
}
