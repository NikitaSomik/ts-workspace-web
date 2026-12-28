import { Outlet, useChildMatches } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';

/** A page of a route whose child routes open as panels beside it. */
export function PageWithPanel({ children }: { children: ReactNode }) {
  const isPanelOpen = useChildMatches({ select: (matches) => matches.length > 0 });

  return (
    <div className={isPanelOpen ? 'beside:grid beside:grid-cols-[minmax(0,1fr)_380px]' : undefined}>
      {/* A panel covers the screen of a phone. The page keeps its place, and so its scroll. */}
      <div className={cn('@container min-w-0', isPanelOpen && 'max-md:invisible')}>{children}</div>
      <Outlet />
    </div>
  );
}
