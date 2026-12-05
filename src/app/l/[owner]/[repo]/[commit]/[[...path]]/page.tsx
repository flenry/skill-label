import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header, Page, linkClass } from '@/components/brand';
import { db } from '@/db/client';
import { Card } from '@/factory/ui/group';
import { Notice } from '@/factory/ui/notice';
import { CATEGORIES, type Category, type Finding, type SkillLabel } from '@/lib/analyze';
import { CATEGORY_INFO } from '@/lib/analyze/categories';
import { getLabel, labelHref, type StoredLabel } from '@/lib/labels';
import { origin } from '@/lib/request';
import { repositoryUrl, sourceLineUrl, treeUrl } from '@/lib/source/github';

type Params = Promise<{ owner: string; repo: string; commit: string; path?: string[] }>;

const decode = (segment: string) => { try { return decodeURIComponent(segment); } catch { return segment; } };

async function load(params: Params): Promise<StoredLabel | null> {
  const { owner, repo, commit, path } = await params;
  return getLabel(db(), { owner, repo, commit, path: (path ?? []).map(decode).join('/') });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const label = await load(params);
  if (!label) return { title: 'No label here' };
  const what = label.skills.length === 1 ? label.skills[0]!.name : `${label.owner}/${label.repo}`;
  return { title: `Label for ${what} at ${label.commit.slice(0, 7)}`, description: `What ${what} reaches for, read from commit ${label.commit} by fixed rules. Not a security audit.` };
}

/** How many findings of a category are shown before the rest fold away. */
const SHOWN = 12;
const anchor = (skill: SkillLabel, index: number) => `skill-${index + 1}-${skill.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const relative = (file: string, root: string) => (root && file.startsWith(`${root}/`) ? file.slice(root.length + 1) : file);
const readAt = (date: Date) => `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(date)} UTC`;

function FindingRow({ finding, label, skill }: { finding: Finding; label: StoredLabel; skill: SkillLabel }) {
  const lines = finding.endLine && finding.endLine > finding.line ? `lines ${finding.line} to ${finding.endLine}` : `line ${finding.line}`;
  const where = `${relative(finding.file, skill.hasSkillFile ? skill.path : '')}, ${lines}`;
  return (
    <li className="px-4 py-3">
      <p className="text-[16px] leading-snug font-bold [overflow-wrap:anywhere]">{finding.summary}</p>
      <pre data-evidence className="mt-2 rounded-[10px] border-2 border-border bg-fill px-3 py-2 font-mono text-[13.5px] leading-relaxed whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">{finding.excerpt}</pre>
      <a className={`${linkClass} text-[15px] [overflow-wrap:anywhere]`} href={sourceLineUrl(label.owner, label.repo, label.commit, finding.file, finding.line, finding.endLine)}>{where}</a>
    </li>
  );
}

function CategorySection({ category, findings, label, skill, id }: { category: Category; findings: Finding[]; label: StoredLabel; skill: SkillLabel; id: string }) {
  const first = findings.slice(0, SHOWN);
  const rest = findings.slice(SHOWN);
  return (
    <section className="mt-6" aria-labelledby={id}>
      <h3 id={id} className="px-1 text-[18px] font-extrabold">{CATEGORY_INFO[category].title} <span className="font-bold text-muted-foreground">({findings.length})</span></h3>
      <Card className="mt-2 overflow-hidden">
        <ul className="[&>*+*]:border-t-2 [&>*+*]:border-border">
          {first.map((finding, i) => <FindingRow key={i} finding={finding} label={label} skill={skill} />)}
        </ul>
        {rest.length ? (
          <details className="border-t-2 border-border">
            <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[15px] font-bold text-link">Show {plural(rest.length, 'more finding')}</summary>
            <ul className="border-t-2 border-border [&>*+*]:border-t-2 [&>*+*]:border-border">
              {rest.map((finding, i) => <FindingRow key={i} finding={finding} label={label} skill={skill} />)}
            </ul>
          </details>
        ) : null}
      </Card>
    </section>
  );
}

function Skill({ skill, index, label, only }: { skill: SkillLabel; index: number; label: StoredLabel; only: boolean }) {
  const id = anchor(skill, index);
  const by = (category: Category) => skill.findings.filter((f) => f.category === category);
  return (
    <section id={id} className={only ? 'mt-8' : 'mt-14 scroll-mt-4'} aria-labelledby={`${id}-name`}>
      <h2 id={`${id}-name`} className="text-[28px] leading-tight font-extrabold tracking-[-0.02em] [overflow-wrap:anywhere]">{skill.name}</h2>
      {skill.description ? <p className="mt-1 text-[16px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">{skill.description}</p> : null}
      <p className="mt-1 text-[15px] text-muted-foreground [overflow-wrap:anywhere]">
        {plural(skill.filesRead, 'file')} read in{' '}
        <a className={linkClass} href={treeUrl(label.owner, label.repo, label.commit, skill.path)}>{skill.path || 'the repository root'}</a>
        {skill.hasSkillFile ? null : ' (no SKILL.md here, so the files were read as one unit)'}
      </p>

      {skill.findings.length === 0 ? <Notice className="mt-4">Nothing found by these checks. That is what the rules saw at this commit, not a promise about what the skill does.</Notice> : null}

      <Card className="mt-4 overflow-hidden">
        <table className="w-full text-left">
          <caption className="sr-only">Findings by check for {skill.name}</caption>
          <thead className="sr-only"><tr><th scope="col">Check</th><th scope="col">Findings</th></tr></thead>
          <tbody className="[&>*+*]:border-t-2 [&>*+*]:border-border">
            {CATEGORIES.map((category) => {
              const count = by(category).length;
              return (
                <tr key={category}>
                  <th scope="row" className="px-4 py-3 align-top font-normal">
                    <span className="block text-[17px] font-extrabold">{CATEGORY_INFO[category].title}</span>
                    <span className="block text-[14px] leading-snug text-muted-foreground">{CATEGORY_INFO[category].meaning}</span>
                  </th>
                  <td className="w-px px-4 py-3 text-right align-top whitespace-nowrap">
                    {count
                      ? <span className="inline-block min-w-9 rounded-full border-2 border-outline bg-highlight px-2.5 py-0.5 text-center text-[16px] font-extrabold text-[#2b1d12]">{count}</span>
                      : <span className="text-[15px] font-bold text-muted-foreground">None found</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {CATEGORIES.map((category) => (by(category).length ? <CategorySection key={category} id={`${id}-${category}`} category={category} findings={by(category)} label={label} skill={skill} /> : null))}

      {skill.mentioned.length ? (
        <section className="mt-6" aria-labelledby={`${id}-mentioned`}>
          <h3 id={`${id}-mentioned`} className="px-1 text-[18px] font-extrabold">Links only mentioned <span className="font-bold text-muted-foreground">({skill.mentioned.length})</span></h3>
          <p className="px-1 text-[14px] text-muted-foreground">Hosts that appear in text or documentation, not in a command. They are not counted as contacts.</p>
          <Card className="mt-2 overflow-hidden">
            <ul className="[&>*+*]:border-t-2 [&>*+*]:border-border">
              {skill.mentioned.slice(0, 40).map((mention) => (
                <li key={mention.host} className="px-4 py-2.5 text-[15px] [overflow-wrap:anywhere]">
                  <span className="font-bold">{mention.host}</span>
                  <span className="text-muted-foreground"> · {plural(mention.count, 'link')}, first in {relative(mention.file, skill.hasSkillFile ? skill.path : '')}, line {mention.line}</span>
                </li>
              ))}
              {skill.mentioned.length > 40 ? <li className="px-4 py-2.5 text-[15px] text-muted-foreground">and {plural(skill.mentioned.length - 40, 'more host')}</li> : null}
            </ul>
          </Card>
        </section>
      ) : null}
    </section>
  );
}

export default async function LabelPage({ params }: { params: Params }) {
  const label = await load(params);
  if (!label) notFound();
  const address = `${await origin()}${labelHref(label)}`;
  const single = label.skills.length === 1;
  return (
    <>
      <Header />
      <Page>
        <p className="text-[15px] font-bold text-muted-foreground">Skill label</p>
        <h1 className="mt-1 text-[32px] leading-[1.1] font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-[40px]">
          {label.owner}/{label.repo}
        </h1>

        <Card className="mt-5 overflow-hidden">
          <dl className="[&>*+*]:border-t-2 [&>*+*]:border-border">
            <div className="px-4 py-3">
              <dt className="text-[14px] font-bold text-muted-foreground">Repository</dt>
              <dd className="text-[16px] [overflow-wrap:anywhere]"><a className={linkClass} href={repositoryUrl(label.owner, label.repo)}>github.com/{label.owner}/{label.repo}</a></dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[14px] font-bold text-muted-foreground">What was read</dt>
              <dd className="text-[16px] [overflow-wrap:anywhere]">{label.path || 'The whole repository'}{label.skipped ? ` (${plural(label.skipped, 'file')} skipped: not text, or over 500 KB)` : ''}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[14px] font-bold text-muted-foreground">Commit</dt>
              <dd className="font-mono text-[14px] [overflow-wrap:anywhere]">{label.commit}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[14px] font-bold text-muted-foreground">Read</dt>
              <dd className="text-[16px]"><time dateTime={label.createdAt.toISOString()}>{readAt(label.createdAt)}</time>, rules version {label.engine}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-[14px] font-bold text-muted-foreground">Permanent address of this label</dt>
              <dd className="text-[15px] [overflow-wrap:anywhere] select-all">{address}</dd>
            </div>
          </dl>
        </Card>

        <Notice className="mt-4">
          An automated reading by fixed rules, not a security audit. It lists what the text of this commit says; it gives no score and no verdict. The rules run nothing and can miss what a script assembles while it runs.
        </Notice>

        {single ? null : (
          <section className="mt-8" aria-labelledby="skills-found">
            <h2 id="skills-found" className="px-1 text-[18px] font-extrabold">{plural(label.skills.length, 'skill')} found</h2>
            <Card className="mt-2 overflow-hidden">
              <ul className="[&>*+*]:border-t-2 [&>*+*]:border-border">
                {label.skills.map((skill, index) => (
                  <li key={index} className="flex min-h-13 items-center justify-between gap-3 px-4">
                    <a className={`${linkClass} min-w-0 text-[16px] [overflow-wrap:anywhere]`} href={`#${anchor(skill, index)}`}>{skill.name}</a>
                    <span className="shrink-0 text-[15px] font-bold text-muted-foreground">{skill.findings.length ? plural(skill.findings.length, 'finding') : 'Nothing found'}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        )}

        {label.skills.map((skill, index) => <Skill key={index} skill={skill} index={index} label={label} only={single} />)}
      </Page>
    </>
  );
}
