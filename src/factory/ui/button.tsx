import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from './cn';

/** Sunday buttons (every size is at least 44px tall; focus is an ink outline that never tints the text's background;
 * disabled is a flat cream pill with muted text, never an opacity fade, so its label stays readable): outlined pills with an offset shadow that press flat. One primary (tomato) per screen. */
export const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-bold transition-[transform,box-shadow,background-color] duration-100 focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-outline disabled:pointer-events-none disabled:border-border disabled:bg-fill disabled:text-muted-foreground disabled:shadow-none',
  {
    variants: {
      variant: {
        primary: 'border-2 border-outline bg-primary text-primary-foreground shadow-pop-sm hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
        secondary: 'border-2 border-outline bg-surface text-foreground shadow-pop-sm hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
        plain: 'text-link underline-offset-4 hover:underline',
        destructive: 'text-destructive underline-offset-4 hover:underline',
        /** 0.1 names, kept for callers. */
        outline: 'border-2 border-outline bg-surface text-foreground shadow-pop-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
        default: 'border-2 border-outline bg-primary text-primary-foreground shadow-pop-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none',
      },
      size: {
        sm: 'h-11 px-4 text-[15px]',
        md: 'h-12 px-5 text-[16px]',
        lg: 'h-13 px-6 text-[17px]',
      },
    },
    compoundVariants: [
      { variant: 'plain', className: 'h-auto min-h-11 px-0 disabled:bg-transparent' },
      { variant: 'destructive', className: 'h-auto min-h-11 px-0 disabled:bg-transparent' },
    ],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({ className, variant, size, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
