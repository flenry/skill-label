import { DEMO_LINK, Header, Page, QUIET_DEMO_LINK, linkClass } from '@/components/brand';
import { Card } from '@/factory/ui/group';
import { Input, Label } from '@/factory/ui/field';
import { Notice } from '@/factory/ui/notice';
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
        <section className="pt-4 pb-8">
          <h1 className="text-[38px] leading-[1.08] font-extrabold tracking-[-0.03em] sm:text-[52px]">Read the <span className="rounded-full bg-highlight px-2 text-[#2b1d12]">label</span> before you install a skill.</h1>
          <p className="mt-4 max-w-[36rem] text-[19px] leading-snug text-muted-foreground">
            An agent skill is plain text that tells your coding agent what to run. Paste its GitHub link and see what it reaches for, with the exact lines.
          </p>
        </section>

        <Card className="p-5">
          <form action={readSkillAction} className="space-y-4">
            {isRefusal(error) ? <Notice tone="error">{REFUSALS[error]} No label was made.</Notice> : null}
            <div>
              <Label htmlFor="link">Link to a skill on GitHub</Label>
              <Input id="link" name="link" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={600}
                defaultValue={link} placeholder="https://github.com/owner/repository" aria-describedby="link-help" />
              <p id="link-help" className="mt-2 text-[14px] text-muted-foreground">A repository, a folder in it, or a SKILL.md file. Public repositories only.</p>
            </div>
            <ReadButton />
          </form>
        </Card>
        <p className="mt-4 text-[15px] text-muted-foreground">
          Nothing to paste? Fill in{' '}
          <a className={linkClass} href={`/?link=${encodeURIComponent(DEMO_LINK)}`}>a demo skill written to trip every check</a>
          {' '}or{' '}
          <a className={linkClass} href={`/?link=${encodeURIComponent(QUIET_DEMO_LINK)}`}>one that trips none</a>.
        </p>

        <section className="mt-12">
          <h2 className="text-[24px] font-extrabold tracking-[-0.02em]">What the label lists</h2>
          <Card className="mt-3 overflow-hidden [&>*+*]:border-t-2 [&>*+*]:border-border">
            {CATEGORIES.map((category) => (
              <div key={category} className="px-4 py-3">
                <h3 className="text-[17px] font-extrabold">{CATEGORY_INFO[category].title}</h3>
                <p className="text-[15px] text-muted-foreground">{CATEGORY_INFO[category].meaning}</p>
              </div>
            ))}
          </Card>
        </section>

        <section className="mt-10">
          <h2 className="text-[24px] font-extrabold tracking-[-0.02em]">What it is, and is not</h2>
          <ul className="mt-3 space-y-2 text-[17px] leading-snug">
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
