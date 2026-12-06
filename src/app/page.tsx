import { DEMO_LINK, Header, Page, QUIET_DEMO_LINK, inlineLinkClass } from '@/components/brand';
import { Card } from '@/factory/ui/ui';
import { CATEGORIES } from '@/lib/analyze';
import { CATEGORY_INFO } from '@/lib/analyze/categories';
import { REFUSALS, isRefusal } from '@/lib/messages';
import { readSkillAction } from './actions';
import { ReadButton } from './read-button';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const error = one(query.error);
  const link = (one(query.link) ?? '').slice(0, 600);
  return (
    <>
      <Header action={false} />
      <Page>
        <section className="pb-10">
          <h1 className="k-display max-w-[14ch]">Read the label before you install a skill.</h1>
          <p className="k-lead mt-5 max-w-[36rem]">
            An agent skill is plain text that tells your coding agent what to run. Paste its GitHub link and see what it reaches for, with the exact lines.
          </p>
        </section>

        <Card raised>
          <form action={readSkillAction} className="space-y-5">
            {isRefusal(error) ? <p role="alert" className="k-alert">{REFUSALS[error]} No label was made.</p> : null}
            <div>
              <label className="k-label" htmlFor="link">Link to a skill on GitHub</label>
              <input className="k-field" id="link" name="link" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={600}
                defaultValue={link} placeholder="github.com/owner/repo" aria-describedby="link-help" />
              <p id="link-help" className="k-help">A repository, a folder in it, or a SKILL.md file. Public repositories only.</p>
            </div>
            <ReadButton />
          </form>
        </Card>
        <p className="k-small k-muted mt-5">
          Nothing to paste? Fill in{' '}
          <a className={inlineLinkClass} href={`/?link=${encodeURIComponent(DEMO_LINK)}`}>a demo skill written to trip every check</a>
          {' '}or{' '}
          <a className={inlineLinkClass} href={`/?link=${encodeURIComponent(QUIET_DEMO_LINK)}`}>one that trips none</a>.
        </p>

        <section className="mt-16">
          <h2 className="k-h3 text-[22px]">What the label lists</h2>
          <Card className="k-divide mt-4 !p-0">
            {CATEGORIES.map((category) => (
              <div key={category} className="px-5 py-4">
                <h3 className="k-strong">{CATEGORY_INFO[category].title}</h3>
                <p className="k-small k-muted mt-0.5">{CATEGORY_INFO[category].meaning}</p>
              </div>
            ))}
          </Card>
        </section>

        <section className="mt-14">
          <h2 className="k-h3 text-[22px]">What it is, and is not</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed">
            <li>Every line on a label quotes the file and line it came from, and links to it on GitHub.</li>
            <li>A label belongs to one commit. Its address never changes, and a newer commit gets its own label.</li>
            <li>It is an automated reading by fixed rules, not a security audit. There is no score and no verdict: you decide.</li>
            <li>The rules read text. They run nothing, and they can miss what a script assembles while it runs.</li>
          </ul>
        </section>
      </Page>
    </>
  );
}
