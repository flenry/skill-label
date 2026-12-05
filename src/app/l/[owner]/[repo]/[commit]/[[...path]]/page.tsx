import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Header, Note, Page, linkClass } from '@/components/brand';
import { db } from '@/db/client';
import { Card } from '@/factory/ui/ui';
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
    <li className="px-5 py-4">
      <p className="k-strong leading-snug [overflow-wrap:anywhere]">{finding.summary}</p>
      <pre data-evidence className="k-code mt-3">{finding.excerpt}</pre>
      <a className={`${linkClass} k-small [overflow-wrap:anywhere]`} href={sourceLineUrl(label.owner, label.repo, label.commit, finding.file, finding.line, finding.endLine)}>{where}</a>
    </li>
  );
}

function CategorySection({ category, findings, label, skill, id }: { category: Category; findings: Finding[]; label: StoredLabel; skill: SkillLabel; id: string }) {
  const first = findings.slice(0, SHOWN);
  const rest = findings.slice(SHOWN);
  return (
    <section className="mt-6" aria-labelledby={id}>
      <h3 id={id} className="k-h3 px-1">{CATEGORY_INFO[category].title} <span className="text-muted">({findings.length})</span></h3>
      <Card className="mt-3 overflow-hidden !p-0">
        <ul className="k-divide">
          {first.map((finding, i) => <FindingRow key={i} finding={finding} label={label} skill={skill} />)}
        </ul>
        {rest.length ? (
          <details className="border-t border-line">
            <summary className="k-small k-strong flex min-h-12 cursor-pointer items-center px-5 underline underline-offset-4">Show {plural(rest.length, 'more finding')}</summary>
            <ul className="k-divide border-t border-line">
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
      <h2 id={`${id}-name`} className="k-h2 [overflow-wrap:anywhere]">{skill.name}</h2>
      {skill.description ? <p className="k-muted mt-2 leading-snug [overflow-wrap:anywhere]">{skill.description}</p> : null}
      <p className="k-small k-muted mt-1 [overflow-wrap:anywhere]">
        {plural(skill.filesRead, 'file')} read in{' '}
        <a className={linkClass} href={treeUrl(label.owner, label.repo, label.commit, skill.path)}>{skill.path || 'the repository root'}</a>
        {skill.hasSkillFile ? null : ' (no SKILL.md here, so the files were read as one unit)'}
      </p>

      {skill.findings.length === 0 ? <Note className="mt-5">Nothing found by these checks. That is what the rules saw at this commit, not a promise about what the skill does.</Note> : null}

      <Card className="mt-5 overflow-hidden !p-0">
        <table className="w-full text-left">
          <caption className="sr-only">Findings by check for {skill.name}</caption>
          <thead className="sr-only"><tr><th scope="col">Check</th><th scope="col">Findings</th></tr></thead>
          <tbody className="k-divide">
            {CATEGORIES.map((category) => {
              const count = by(category).length;
              return (
                <tr key={category}>
                  <th scope="row" className="px-5 py-4 align-top font-normal">
                    <span className="k-strong block">{CATEGORY_INFO[category].title}</span>
                    <span className="k-small k-muted block leading-snug">{CATEGORY_INFO[category].meaning}</span>
                  </th>
                  <td className="w-px px-5 py-4 text-right align-top whitespace-nowrap">
                    {count
                      ? <span className="k-count">{count}</span>
                      : <span className="k-small k-muted">None found</span>}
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
          <h3 id={`${id}-mentioned`} className="k-h3 px-1">Links only mentioned <span className="text-muted">({skill.mentioned.length})</span></h3>
          <p className="k-small k-muted mt-1 px-1">Hosts that appear in text or documentation, not in a command. They are not counted as contacts.</p>
          <Card className="mt-3 overflow-hidden !p-0">
            <ul className="k-divide">
              {skill.mentioned.slice(0, 40).map((mention) => (
                <li key={mention.host} className="k-small px-5 py-3 [overflow-wrap:anywhere]">
                  <span className="k-strong">{mention.host}</span>
                  <span className="k-muted"> · {plural(mention.count, 'link')}, first in {relative(mention.file, skill.hasSkillFile ? skill.path : '')}, line {mention.line}</span>
                </li>
              ))}
              {skill.mentioned.length > 40 ? <li className="k-small k-muted px-5 py-3">and {plural(skill.mentioned.length - 40, 'more host')}</li> : null}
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
        <p className="k-eyebrow">Skill label</p>
        <h1 className="k-h2 mt-2 [overflow-wrap:anywhere]">
          {label.owner}/{label.repo}
        </h1>

        <Card className="mt-6 overflow-hidden !p-0">
          <dl className="k-divide">
            <div className="px-5 py-4">
              <dt className="k-small k-muted">Repository</dt>
              <dd className="mt-0.5 [overflow-wrap:anywhere]"><a className={linkClass} href={repositoryUrl(label.owner, label.repo)}>github.com/{label.owner}/{label.repo}</a></dd>
            </div>
            <div className="px-5 py-4">
              <dt className="k-small k-muted">What was read</dt>
              <dd className="mt-0.5 [overflow-wrap:anywhere]">{label.path || 'The whole repository'}{label.skipped ? ` (${plural(label.skipped, 'file')} skipped: not text, or over 500 KB)` : ''}</dd>
            </div>
            <div className="px-5 py-4">
              <dt className="k-small k-muted">Commit</dt>
              <dd className="mt-0.5 font-mono text-[14px] [overflow-wrap:anywhere]">{label.commit}</dd>
            </div>
            <div className="px-5 py-4">
              <dt className="k-small k-muted">Read</dt>
              <dd className="mt-0.5"><time dateTime={label.createdAt.toISOString()}>{readAt(label.createdAt)}</time>, rules version {label.engine}</dd>
            </div>
            <div className="px-5 py-4">
              <dt className="k-small k-muted">Permanent address of this label</dt>
              <dd className="mt-0.5 text-[15px] [overflow-wrap:anywhere] select-all">{address}</dd>
            </div>
          </dl>
        </Card>

        <Note className="mt-4">
          An automated reading by fixed rules, not a security audit. It lists what the text of this commit says; it gives no score and no verdict. The rules run nothing and can miss what a script assembles while it runs.
        </Note>

        {single ? null : (
          <section className="mt-8" aria-labelledby="skills-found">
            <h2 id="skills-found" className="k-h3 px-1">{plural(label.skills.length, 'skill')} found</h2>
            <Card className="mt-3 overflow-hidden !p-0">
              <ul className="k-divide">
                {label.skills.map((skill, index) => (
                  <li key={index} className="flex min-h-13 items-center justify-between gap-3 px-5">
                    <a className={`${linkClass} min-w-0 [overflow-wrap:anywhere]`} href={`#${anchor(skill, index)}`}>{skill.name}</a>
                    <span className="k-small k-muted shrink-0">{skill.findings.length ? plural(skill.findings.length, 'finding') : 'Nothing found'}</span>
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
