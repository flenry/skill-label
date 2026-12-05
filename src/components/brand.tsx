import Link from 'next/link';
import type { ReactNode } from 'react';

export const DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/risky-skill';
export const QUIET_DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/quiet-skill';

/** Skill label's mark: a tomato luggage tag with an ink outline and two ink lines of "print". */
export function Mark({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={className}>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h9.6a2.5 2.5 0 0 1 1.8.7l6 6a2.5 2.5 0 0 1 0 3.6l-6 6a2.5 2.5 0 0 1-1.8.7H6.5A2.5 2.5 0 0 1 4 19.5z" fill="var(--primary)" stroke="var(--outline)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8 11h7M8 15h5" stroke="var(--primary-foreground)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="19.5" cy="13.5" r="1.4" fill="var(--primary-foreground)" />
    </svg>
  );
}

export function Header({ action = true }: { action?: boolean }) {
  return (
    <header className="mx-auto flex h-16 max-w-[720px] items-center justify-between px-5">
      <Link href="/" className="flex min-h-11 items-center gap-2 rounded-full text-[18px] font-extrabold tracking-tight">
        <Mark />
        Skill label
      </Link>
      {action ? <Link href="/" className="inline-flex min-h-11 items-center text-[15px] font-bold text-link underline-offset-4 hover:underline">Read another</Link> : null}
    </header>
  );
}

/** Page column used by every screen, with the same closing note everywhere. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 pt-4 pb-16 sm:pt-8">
      {children}
      <footer className="mt-14 border-t-2 border-border pt-5 text-[14px] leading-relaxed text-muted-foreground">
        Skill label reads public GitHub repositories as text and runs nothing from them. The rules and this site are open:{' '}
        <a className="inline-flex min-h-11 items-center font-bold text-link underline-offset-4 hover:underline" href="https://github.com/flenry/skill-label">github.com/flenry/skill-label</a>
      </footer>
    </main>
  );
}

export const linkClass = 'inline-flex min-h-11 items-center font-bold text-link underline-offset-4 hover:underline';
