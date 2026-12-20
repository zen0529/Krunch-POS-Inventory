import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-24 w-full rounded-md border border-input-border bg-surface px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
