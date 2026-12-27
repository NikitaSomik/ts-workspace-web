import type { ReactNode } from 'react';
import { Alert, alertVariants } from '#components/ui/alert';

const LAYOUT = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2';

/** Says what went wrong and what can be done, in the place it concerns. */
export function Message({ children }: { children: ReactNode }) {
  return <Alert className={LAYOUT}>{children}</Alert>;
}

/** Says what has just been done, when the page itself does not show it. */
export function Notice({ children }: { children: ReactNode }) {
  return <output className={alertVariants({ className: LAYOUT })}>{children}</output>;
}
