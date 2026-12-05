import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

/** The Sunday surface: white, ink outline, offset shadow. */
export const cardClass = 'rounded-[18px] border-2 border-outline bg-surface shadow-pop';

/** A standalone card (e.g. one list item). */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(cardClass, className)} {...props} />;
}

/** A titled group of rows in one card, with soft dividers between rows. */
export function Group({ title, footer, className, children, ...props }: Omit<ComponentProps<'section'>, 'title'> & { title?: ReactNode; footer?: ReactNode }) {
  return (
    <section className={cn('space-y-2', className)} {...props}>
      {title ? <h2 className="px-1 text-[15px] font-extrabold text-foreground">{title}</h2> : null}
      <div className={cn(cardClass, 'overflow-hidden [&>*+*]:border-t-2 [&>*+*]:border-border')}>{children}</div>
      {footer ? <p className="px-1 text-[13px] text-muted-foreground">{footer}</p> : null}
    </section>
  );
}

/** One row: content on the left, an optional trailing detail or control on the right. */
export function Row({ className, trailing, children, ...props }: ComponentProps<'div'> & { trailing?: ReactNode }) {
  return (
    // A row whose text field has focus shows an inset ink outline (the field itself shows none). Buttons in a row
    // keep their own outline and the row stays plain, so there is exactly one focus indicator at a time.
    <div className={cn('flex min-h-13 items-center gap-3 px-4 py-3 has-[input:focus,textarea:focus,select:focus]:shadow-[inset_0_0_0_2px_var(--outline)] [&_input]:outline-none [&_textarea]:outline-none [&_select]:outline-none', className)} {...props}>
      <div className="min-w-0 flex-1">{children}</div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  );
}
