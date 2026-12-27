import { Link } from '@tanstack/react-router';
import { CheckIcon, ChevronDownIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from '#components/ui/dropdown-menu';
import { SideMenuTrigger } from '../ui/side-menu-trigger';
import type { Workspace } from './workspaces';

type WorkspaceMenuProps = { current: Workspace; workspaces: Workspace[] };

/** The name of the open workspace, and a menu of the others and of a new one. */
export function WorkspaceMenu({ current, workspaces }: WorkspaceMenuProps) {
  // The menu opens inside the page's header, not at the end of the body, outside its landmarks.
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  return (
    <div ref={setContainer} className="min-w-0">
      <DropdownMenu>
        <SideMenuTrigger title={current.name}>
          <Mark name={current.name} />
          <span className="flex-1 truncate font-semibold">{current.name}</span>
          <ChevronDownIcon className="size-4 flex-none" />
        </SideMenuTrigger>
        <DropdownMenuContent
          container={container}
          className="w-auto max-w-[min(20rem,90vw)] min-w-52"
        >
          {workspaces.map(({ id, name }) => (
            <DropdownMenuLinkItem
              key={id}
              closeOnClick
              render={<Link to="/workspaces/$workspaceId/tasks" params={{ workspaceId: id }} />}
            >
              <span className="flex-1 truncate">{name}</span>
              {id === current.id && <CheckIcon />}
            </DropdownMenuLinkItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLinkItem closeOnClick render={<Link to="/workspaces/new" />}>
            <PlusIcon />
            New workspace
          </DropdownMenuLinkItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Mark({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 flex-none items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground"
    >
      {Array.from(name.trim()).at(0)?.toUpperCase()}
    </span>
  );
}
