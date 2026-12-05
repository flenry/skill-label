import type { ComponentProps } from 'react';
import { cn } from './cn';
import { ChevronDown } from './icons';

/** Text fields: white, ink outline, 44px+, 17px text so iOS never zooms; ink focus outline outside the field. */
export const fieldClass =
  'block w-full rounded-[14px] border-2 border-outline bg-surface px-3.5 text-[17px] text-foreground placeholder:text-muted-foreground transition-shadow disabled:border-border disabled:bg-fill disabled:text-muted-foreground';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClass, 'h-12', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClass, 'min-h-20 py-2.5', className)} {...props} />;
}

/** Select with a chevron that follows the theme. `className` sizes the wrapper (for example `flex-1`). */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select className={cn(fieldClass, 'h-12 appearance-none pr-10')} {...props} />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted-foreground" />
    </span>
  );
}

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('mb-1.5 block text-[14px] font-bold text-foreground', className)} {...props} />;
}
