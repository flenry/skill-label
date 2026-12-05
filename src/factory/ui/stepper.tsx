'use client';

import { useState } from 'react';
import { cn } from './cn';

/** −/+ stepper for small counts, outlined pill with 44px buttons. Submits its value through a hidden input. */
export function Stepper({ name, label, min = 1, max = 99, defaultValue = 1, className }: {
  name: string; label: string; min?: number; max?: number; defaultValue?: number; className?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const step = (d: number) => setValue((v) => Math.min(max, Math.max(min, v + d)));
  const button = 'flex size-11 items-center justify-center rounded-full text-[19px] font-bold leading-none text-foreground transition-colors hover:bg-fill focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-outline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent';
  return (
    <div className={cn('inline-flex h-12 items-center gap-0 rounded-full border-2 border-outline bg-surface px-0.5', className)} role="group" aria-label={label}>
      <button type="button" className={button} onClick={() => step(-1)} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>−</button>
      <output className="w-6 text-center text-[16px] font-extrabold tabular-nums" aria-live="polite">{value}</output>
      <button type="button" className={button} onClick={() => step(1)} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>+</button>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
