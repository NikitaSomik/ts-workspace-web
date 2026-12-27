import * as React from 'react';
import { cn } from 'cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-16 w-full resize-y rounded-2xl border border-control bg-background px-2.5 py-2 text-base transition-[color,box-shadow] duration-200 placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:text-sm pointer-coarse:text-base',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
