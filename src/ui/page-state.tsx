import type { ReactNode } from 'react';

const LAYOUT =
  'flex flex-col items-start gap-3 px-5 py-12 [&_a]:underline [&_a]:underline-offset-4 [&_p]:max-w-[56ch] [&_p]:text-muted-foreground';

/** What a page shows in place of its content: nothing yet, nothing here, or a failure. */
export function PageState({ children }: { children: ReactNode }) {
  return <div className={LAYOUT}>{children}</div>;
}

/** The same where there is no page around it, so it is the page's main content itself. */
export function WholePageState({ children }: { children: ReactNode }) {
  return <main className={LAYOUT}>{children}</main>;
}
