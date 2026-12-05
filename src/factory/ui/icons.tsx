import type { ComponentProps } from 'react';
import { cn } from './cn';

/**
 * Small icons. A disc takes the current text colour (so it follows link, destructive and disabled states) and
 * its glyph is knocked out in the surface colour, which keeps the glyph at 4.5:1 or better in both themes.
 * Decorative by default (aria-hidden): the control that holds one must carry the accessible name.
 */
type IconProps = Omit<ComponentProps<'svg'>, 'children'>;
const base = (className?: string) => cn('size-5 shrink-0', className);

export function CirclePlus({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={base(className)} {...props}>
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path d="M10 5.5v9M5.5 10h9" fill="none" stroke="var(--surface)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function CircleMinus({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={base(className)} {...props}>
      <circle cx="10" cy="10" r="9" fill="currentColor" />
      <path d="M5.5 10h9" fill="none" stroke="var(--surface)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Chevron for selects and disclosure rows; takes the current text colour. */
export function ChevronDown({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 12 8" aria-hidden="true" className={cn('h-2 w-3 shrink-0', className)} {...props}>
      <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
