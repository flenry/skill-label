import Link from 'next/link';
import type { ReactNode } from 'react';

export const DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/risky-skill';
export const QUIET_DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/quiet-skill';

/** Skill label's mark: a tomato label with an ink outline, a heavy title bar and two lines of "print". */
export function Mark({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={className}>
      <rect x="3" y="2" width="22" height="24" rx="5" fill="var(--primary)" stroke="var(--outline)" strokeWidth="2" />
      <path d="M8 8.5h12" stroke="var(--primary-foreground)" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M8 14.5h12M8 19.5h7" stroke="var(--primary-foreground)" strokeWidth="2" strokeLinecap="round" />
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
