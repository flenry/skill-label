import Link from 'next/link';
import type { ReactNode } from 'react';

export const DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/risky-skill';
export const QUIET_DEMO_LINK = 'https://github.com/flenry/skill-label/tree/main/examples/quiet-skill';

/** Skill label's mark: a label with a heavy title bar and two lines of "print", in the theme's accent. */
export function Mark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={`${className} shrink-0`}>
      <rect x="3" y="2" width="22" height="24" rx="6" fill="var(--accent)" />
      <path d="M8 8.5h12" fill="none" stroke="var(--accent-fg)" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M8 14.5h12M8 19.5h7" fill="none" stroke="var(--accent-fg)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** The reading column every screen uses: narrower than the kit's page width, because a label is read top to bottom. */
const column = 'mx-auto w-full max-w-[760px] px-5';

export function Header({ action = true }: { action?: boolean }) {
  return (
    <header className="k-nav">
      <div className={`${column} flex min-h-16 items-center justify-between`}>
        <Link href="/" className="k-strong inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap text-[17px]">
          <Mark />
          Skill label
        </Link>
        {action ? <Link href="/" className="k-navlink">Read another</Link> : null}
      </div>
    </header>
  );
}

/** Page column used by every screen, with the same closing note everywhere. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <main className={`${column} pt-8 pb-16 sm:pt-12`}>
      {children}
      <footer className="k-small k-muted mt-16 border-t border-line pt-5 leading-relaxed">
        <p>Skill label reads public GitHub repositories as text and runs nothing from them. The rules and this site are open:</p>
        {/* On its own line, so its focus ring has room and does not touch the sentence above. */}
        <a className="k-link mt-1" href="https://github.com/flenry/skill-label">github.com/flenry/skill-label</a>
      </footer>
    </main>
  );
}

/** A quiet framed note. */
export function Note({ className = '', children }: { className?: string; children: ReactNode }) {
  return <p role="status" className={`rounded-card border border-line bg-surface-2 px-4 py-3 text-[15px] leading-relaxed ${className}`}>{children}</p>;
}

export const linkClass = 'k-link';
/** A link inside a sentence keeps the line's height (WCAG 2.5.8); anywhere else use linkClass, 44px tall. */
export const inlineLinkClass = 'k-link-inline';
