import type { ReactNode } from 'react';
import { cn } from './cn';

/** Inline message with an outline: cream by default, sunflower for confirmations, a red frame and mark for errors.
 *  Text is always ink-on-surface so it keeps full contrast in every tone and theme. */
export function Notice({ tone = 'info', className, children }: { tone?: 'info' | 'success' | 'error'; className?: string; children: ReactNode }) {
  return (
    <p role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-[14px] border-2 px-4 py-3 text-[15px] font-medium',
        tone === 'error' ? 'border-destructive bg-surface text-foreground before:mr-2 before:font-extrabold before:text-destructive before:content-["!"]'
          : tone === 'success' ? 'border-outline bg-highlight text-[#2b1d12]'
            : 'border-outline bg-fill text-foreground', className)}>
      {children}
    </p>
  );
}
