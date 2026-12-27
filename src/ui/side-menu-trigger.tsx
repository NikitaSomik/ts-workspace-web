import type { ReactNode } from 'react';
import { DropdownMenuTrigger } from '#components/ui/dropdown-menu';

/** Opens a menu of the page's side: the workspaces, or the user's own. */
export function SideMenuTrigger({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <DropdownMenuTrigger
      title={title}
      className="flex h-11 w-full min-w-0 items-center gap-2 rounded-xl px-2 text-left hover:bg-accent data-popup-open:bg-accent"
    >
      {children}
    </DropdownMenuTrigger>
  );
}
