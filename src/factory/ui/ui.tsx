/** The factory kit's components (see DESIGN.md). Nothing here names a colour, a size or a radius: the theme decides (kit.css reads its tokens). */
import type { ComponentProps, ReactNode } from 'react';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size, className, ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'secondary'; size?: 'lg' }) {
  return <button className={cx('k-btn', `k-btn-${variant}`, size === 'lg' && 'k-btn-lg', className)} {...props} />;
}
export function ButtonLink({ variant = 'primary', size, className, ...props }: ComponentProps<'a'> & { variant?: 'primary' | 'secondary'; size?: 'lg' }) {
  return <a className={cx('k-btn', `k-btn-${variant}`, size === 'lg' && 'k-btn-lg', className)} {...props} />;
}

/** A labelled text field. `error` marks it invalid and shows the message beneath, tied to the field for screen readers. */
export function Field({ label, help, error, id, ...props }: ComponentProps<'input'> & { label: string; help?: string; error?: string; id: string }) {
  const described = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label className="k-label" htmlFor={id}>{label}</label>
      <input className="k-field" id={id} aria-describedby={described} aria-invalid={error ? true : undefined} {...props} />
      {help ? <p className="k-help" id={`${id}-help`}>{help}</p> : null}
      {error ? <p className="k-error" id={`${id}-error`}>{error}</p> : null}
    </div>
  );
}
export function TextareaField({ label, id, ...props }: ComponentProps<'textarea'> & { label: string; id: string }) {
  return (
    <div>
      <label className="k-label" htmlFor={id}>{label}</label>
      <textarea className="k-field" id={id} {...props} />
    </div>
  );
}
export function SelectField({ label, id, children, ...props }: ComponentProps<'select'> & { label: string; id: string }) {
  return (
    <div>
      <label className="k-label" htmlFor={id}>{label}</label>
      <select className="k-field" id={id} {...props}>{children}</select>
    </div>
  );
}

export function Card({ tint, raised, quiet, className, ...props }: ComponentProps<'div'> & { tint?: 1 | 2 | 3 | 4; raised?: boolean; quiet?: boolean }) {
  return <div className={cx('k-card', tint && `k-tint-${tint}`, raised && 'k-card-raised', quiet && 'k-card-quiet', className)} {...props} />;
}

export function Section({ eyebrow, title, lead, children, id }: { eyebrow?: string; title: ReactNode; lead?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="k-section" id={id}>
      <div className="k-container">
        <div className="max-w-[46rem]">
          {eyebrow ? <p className="k-eyebrow mb-4">{eyebrow}</p> : null}
          <h2 className="k-h2">{title}</h2>
          {lead ? <p className="k-lead mt-5">{lead}</p> : null}
        </div>
        <div className="mt-10 sm:mt-14">{children}</div>
      </div>
    </section>
  );
}

export function SiteNav({ name, links, action, home = '#top' }: { name: ReactNode; links: { label: string; href: string }[]; action?: ReactNode; home?: string }) {
  return (
    <header className="k-nav">
      <div className="k-container flex min-h-[72px] items-center justify-between gap-4">
        <a href={home} className="k-strong inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap text-[19px]">{name}</a>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((link) => <a key={link.href} className="k-navlink" href={link.href}>{link.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          {action}
          <details className="relative md:hidden">
            <summary className="k-btn k-btn-secondary list-none px-4 [&::-webkit-details-marker]:hidden">Menu</summary>
            <nav aria-label="Main, small screens" className="k-card k-card-raised absolute right-0 mt-2 flex w-56 flex-col p-2">
              {links.map((link) => <a key={link.href} className="k-navlink" href={link.href}>{link.label}</a>)}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ name, note, columns, legal }: { name: ReactNode; note: string; columns: { title: string; links: { label: string; href: string }[] }[]; legal: string }) {
  return (
    <footer className="k-footer">
      <div className="k-container grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <p className="k-strong flex items-center gap-2.5 text-[19px]">{name}</p>
          <p className="k-small k-muted mt-3 max-w-[22rem]">{note}</p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="k-small k-muted k-strong">{column.title}</h3>
            <ul className="mt-2">
              {column.links.map((link) => <li key={link.label}><a className="k-small inline-flex min-h-11 items-center hover:underline" href={link.href}>{link.label}</a></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="k-container k-small k-muted border-t border-line py-6">{legal}</div>
    </footer>
  );
}

export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cx('k-badge', className)} {...props} />;
}
/** A small number in the accent colour, for counts in lists and tables. */
export function Count({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cx('k-count', className)} {...props} />;
}

/** An error summary at the top of a form: a framed message, announced to screen readers. */
export function Alert({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="k-alert" role="alert"><strong>{title}</strong>{children ? <> {children}</> : null}</div>;
}

/** Big figures with a line of text each. */
export function Stats({ items }: { items: { figure: string; text: string }[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.text} className="flex items-baseline gap-4 sm:block">
          <dt className="k-h2 sm:mb-2">{item.figure}</dt>
          <dd className="k-muted">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Questions that open in place. Works without JavaScript. */
export function Faq({ items }: { items: { question: string; answer: ReactNode }[] }) {
  return (
    <div className="max-w-[52rem]">
      {items.map((item, index) => (
        <details key={item.question} className="k-faq" open={index === 0}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function Testimonial({ quote, name, role, initials, tint = 3 }: { quote: string; name: string; role: string; initials: string; tint?: 1 | 2 | 3 | 4 }) {
  return (
    <Card tint={tint} className="k-panel !p-[clamp(28px,6vw,80px)]">
      <blockquote>
        <p className="k-quote max-w-[24ch] sm:max-w-[30ch]">“{quote}”</p>
        <footer className="mt-8 flex items-center gap-4">
          <span className="k-avatar" aria-hidden="true">{initials}</span>
          <span><span className="k-strong block">{name}</span><span className="k-small opacity-90">{role}</span></span>
        </footer>
      </blockquote>
    </Card>
  );
}

export interface Tier { name: string; price: string; note: string; points: string[]; action: string; href: string; featured?: boolean; badge?: string }
/** Price tiers side by side; the featured one is filled. */
export function PricingTiers({ tiers }: { tiers: Tier[] }) {
  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-3 lg:gap-6">
      {tiers.map((tier) => (
        <Card key={tier.name} tint={tier.featured ? 1 : undefined} raised={tier.featured} className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="k-h3">{tier.name}</h3>
            {tier.badge ? <Badge>{tier.badge}</Badge> : null}
          </div>
          <p><span className="k-price block">{tier.price}</span><span className={cx('k-small mt-2 block', tier.featured ? 'opacity-90' : 'k-muted')}>{tier.note}</span></p>
          <ul className="k-ticks">{tier.points.map((point) => <li key={point}>{point}</li>)}</ul>
          <div className="mt-auto pt-2">
            <a className={cx('k-btn w-full', tier.featured ? 'k-tint-2' : 'k-btn-secondary')} href={tier.href}>{tier.action}</a>
          </div>
        </Card>
      ))}
    </div>
  );
}

/** What a list shows before it has anything in it: what belongs here and the one action that adds it. */
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="k-empty">
      <p className="k-h3">{title}</p>
      <p className="k-muted max-w-[30rem]">{text}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/** The first screen: a filled panel with a badge, the headline, one or two lines, actions, and an optional aside (a form, a picture). */
export function Hero({ badge, title, lead, actions, aside, tint = 1 }: { badge?: string; title: ReactNode; lead?: ReactNode; actions?: ReactNode; aside?: ReactNode; tint?: 1 | 2 | 3 | 4 }) {
  return (
    <section className="k-container pt-6 sm:pt-10">
      <div className={cx('k-card k-panel grid items-end gap-10 !p-[clamp(24px,5vw,72px)]', `k-tint-${tint}`, aside ? 'lg:grid-cols-[1.25fr_1fr]' : null)}>
        <div>
          {badge ? <p className="k-badge">{badge}</p> : null}
          <h1 className={cx('k-display', badge ? 'mt-6' : null)}>{title}</h1>
          {lead ? <p className="k-lead mt-6 max-w-[36rem] !text-current opacity-90">{lead}</p> : null}
          {actions ? <div className="mt-8 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
        {aside}
      </div>
    </section>
  );
}

/** Cards in a grid, three across on wide screens. A card with a tint stands out as the one to notice. */
export function FeatureGrid({ items }: { items: { title: string; text: string; tint?: 1 | 2 | 3 | 4 }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {items.map((item) => (
        <Card key={item.title} tint={item.tint} className="flex min-h-[200px] flex-col justify-between gap-8">
          <h3 className="k-h3">{item.title}</h3>
          <p className={item.tint ? undefined : 'k-muted'}>{item.text}</p>
        </Card>
      ))}
    </div>
  );
}

/** The closing band: one sentence and one action. */
export function CallToAction({ title, action, href, tint = 2 }: { title: string; action: string; href: string; tint?: 1 | 2 | 3 | 4 }) {
  const button = tint === 1 ? 2 : 1;
  return (
    <section className="k-container k-section !pt-0">
      <div className={cx('k-card k-panel !p-[clamp(28px,6vw,88px)] text-center', `k-tint-${tint}`)}>
        <h2 className="k-h2 mx-auto max-w-[20ch]">{title}</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a className={cx('k-btn k-btn-lg', `k-tint-${button}`)} href={href}>{action}</a>
        </div>
      </div>
    </section>
  );
}

/** The frame of a signed-in app: a top bar with the product name, the app's sections and the account controls. */
export function AppShell({ name, home, links, account, children }: { name: ReactNode; home: string; links: { label: string; href: string; current?: boolean }[]; account: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="k-nav">
        <div className="k-container flex min-h-[64px] flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
          <div className="flex items-center gap-2">
            <a href={home} className="k-strong mr-2 inline-flex min-h-11 items-center gap-2.5 text-[18px]">{name}</a>
            <nav aria-label="App" className="flex items-center gap-1">
              {links.map((link) => <a key={link.href} className="k-navlink" href={link.href} aria-current={link.current ? 'page' : undefined}>{link.label}</a>)}
            </nav>
          </div>
          <div className="flex items-center gap-2">{account}</div>
        </div>
      </header>
      <main className="k-container py-8 sm:py-12">{children}</main>
    </>
  );
}

/** The heading of an app screen, with the screen's main action on the right. */
export function PageHeader({ title, lead, action }: { title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 max-w-full">
        <h1 className="k-h2 [overflow-wrap:anywhere]">{title}</h1>
        {lead ? <p className="k-muted mt-2 [overflow-wrap:anywhere]">{lead}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Grey bars in place of content that is still loading. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="k-card k-divide !p-0" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="k-row"><span className="k-skeleton" style={{ width: `${55 - i * 9}%` }} /><span className="k-skeleton" style={{ width: 64 }} /></div>)}
    </div>
  );
}
