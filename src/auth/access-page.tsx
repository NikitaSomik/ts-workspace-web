import type { ReactNode } from 'react';
import { Card } from '#components/ui/card';
import { PageTitle } from '../ui/page-title';

/** The frame of the pages that need no session: sign-in, registration, a new password. */
export function AccessPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-sidebar px-5 pt-[12vh] pb-12">
      <div className="text-lg font-semibold">Workspace</div>
      <Card className="w-full max-w-sm gap-4 px-6 py-7 wrap-anywhere [&_p_a]:underline [&_p_a]:underline-offset-4">
        <PageTitle key={title}>{title}</PageTitle>
        {children}
      </Card>
    </main>
  );
}
