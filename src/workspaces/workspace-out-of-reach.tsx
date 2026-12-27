import { Link } from '@tanstack/react-router';
import { PageState } from '../ui/page-state';
import { PageTitle } from '../ui/page-title';

export function WorkspaceOutOfReach() {
  return (
    <PageState>
      <PageTitle>This page isn’t here, or you can’t see it</PageTitle>
      <Link to="/">Go to your workspaces</Link>
    </PageState>
  );
}
