/**
 * The label rules. Pure text analysis: nothing from a skill is ever executed, and the same files always give
 * the same label. Every finding points at the file and line it was read from.
 */
import { lineRules, paragraphRules, isLocalHost, URL_PATTERN } from './rules';

export const ENGINE = 'rules-1';

export const CATEGORIES = ['contacts', 'sends', 'runs-remote-code', 'unpinned', 'sidesteps-checks'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface SourceFile { path: string; text: string }

export interface Finding {
  category: Category;
  /** Stable rule id, for tests and for explaining the label. */
  rule: string;
  /** One plain sentence. */
  summary: string;
  file: string;
  line: number;
  /** The text the finding is based on, whitespace collapsed, at most 300 characters. */
  excerpt: string;
  host?: string;
}

export interface Mention { host: string; count: number; file: string; line: number }

export interface SkillLabel {
  name: string;
  description: string | null;
  /** Folder (or single file) the skill was read from, relative to the repository root. */
  path: string;
  filesRead: number;
  /** False when no SKILL.md was found and the folder was read as a whole. */
  hasSkillFile: boolean;
  findings: Finding[];
  mentioned: Mention[];
}

export interface Label { engine: string; skills: SkillLabel[] }

/** A physical line, or several joined by trailing backslashes, numbered by its first line. */
export interface LogicalLine { line: number; text: string; /** Inside a fenced code block of a Markdown file. */ fenced: boolean }

const READABLE = /\.(md|mdx|markdown|txt|sh|bash|zsh|fish|ps1|py|js|mjs|cjs|ts|mts|json|ya?ml|toml|rb|pl)$/i;
const SKIP_DIR = /(^|\/)(node_modules|\.git|dist|build|vendor)(\/|$)/;
const dirname = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const basename = (p: string) => p.slice(p.lastIndexOf('/') + 1);
/** Plain code-unit order, so labels do not depend on the server's locale. */
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const within = (path: string, dir: string) => dir === '' || path === dir || path.startsWith(`${dir}/`);

export const excerpt = (text: string) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > 300 ? `${flat.slice(0, 299)}…` : flat;
};

export function logicalLines(text: string): LogicalLine[] {
  const out: LogicalLine[] = [];
  const lines = text.split(/\r?\n/);
  let fenced = false;
  for (let i = 0; i < lines.length; i++) {
    const start = i;
    let joined = lines[i]!;
    if (/^\s*(```|~~~)/.test(joined)) { fenced = !fenced; out.push({ line: start + 1, text: '', fenced: false }); continue; }
    while (/\\\s*$/.test(joined) && i + 1 < lines.length) joined = `${joined.replace(/\\\s*$/, ' ')}${lines[++i]!.trim()}`;
    out.push({ line: start + 1, text: joined, fenced });
  }
  return out;
}

/** Blocks of consecutive non-empty lines; code fences end a block. */
function paragraphs(text: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  let current: { line: number; text: string } | null = null;
  text.split(/\r?\n/).forEach((raw, index) => {
    if (raw.trim() === '' || /^\s*(```|~~~)/.test(raw)) { current = null; return; }
    if (current) current.text += ` ${raw.trim()}`;
    else out.push((current = { line: index + 1, text: raw.trim() }));
  });
  return out;
}

function frontmatter(text: string): { name?: string; description?: string } {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
  if (!block) return {};
  const field = (key: string) => new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, 'm').exec(block)?.[1];
  return { name: field('name'), description: field('description') };
}

function readFile(file: SourceFile): { findings: Finding[]; urls: { host: string; line: number; contacted: boolean }[] } {
  const prose = /\.(md|mdx|markdown|txt)$/i.test(file.path);
  const findings: Finding[] = [];
  const urls: { host: string; line: number; contacted: boolean }[] = [];
  const lines = logicalLines(file.text);
  const context = { prose, downloads: new Map<string, number>() };
  for (const logical of lines) {
    const found = lineRules(logical, context);
    for (const f of found) findings.push({ ...f, file: file.path, line: logical.line, excerpt: excerpt(logical.text) });
    const contacted = new Set(found.filter((f) => f.category === 'contacts').map((f) => f.host));
    for (const match of logical.text.matchAll(URL_PATTERN)) {
      const host = match[1]!.toLowerCase();
      if (!isLocalHost(host)) urls.push({ host, line: logical.line, contacted: contacted.has(host) });
    }
  }
  if (prose) {
    for (const paragraph of paragraphs(file.text)) {
      for (const f of paragraphRules(paragraph.text)) findings.push({ ...f, file: file.path, line: paragraph.line, excerpt: excerpt(f.sentence ?? paragraph.text) });
    }
  }
  return { findings, urls };
}

function labelSkill(path: string, files: SourceFile[], skillFile: SourceFile | undefined): SkillLabel {
  const meta = skillFile ? frontmatter(skillFile.text) : {};
  const findings: Finding[] = [];
  const contactedHosts = new Set<string>();
  const mentions = new Map<string, Mention>();
  const pending: { host: string; file: string; line: number }[] = [];
  for (const file of [...files].sort((a, b) => order(a.path, b.path))) {
    const read = readFile(file);
    findings.push(...read.findings);
    for (const url of read.urls) {
      if (url.contacted) contactedHosts.add(url.host);
      else pending.push({ host: url.host, file: file.path, line: url.line });
    }
  }
  for (const m of pending) {
    if (contactedHosts.has(m.host)) continue;
    const seen = mentions.get(m.host);
    if (seen) seen.count += 1;
    else mentions.set(m.host, { host: m.host, count: 1, file: m.file, line: m.line });
  }
  const seen = new Set<string>();
  const unique = findings.filter((f) => {
    const key = `${f.category}|${f.file}|${f.line}|${f.summary}`;
    return seen.has(key) ? false : (seen.add(key), true);
  });
  unique.sort((a, b) => order(a.file, b.file) || a.line - b.line || CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category));
  return {
    name: meta.name ?? (basename(path).replace(/\.[^.]+$/, '') || 'repository'),
    description: meta.description ?? null,
    path,
    filesRead: files.length,
    hasSkillFile: Boolean(skillFile),
    findings: unique.map(({ category, rule, summary, file, line, excerpt: text, host }) => ({ category, rule, summary, file, line, excerpt: text, ...(host ? { host } : {}) })),
    mentioned: [...mentions.values()].sort((a, b) => order(a.host, b.host)),
  };
}

/**
 * Label every skill under `root` ('' for the whole repository, a folder, or one file). A skill is a folder that
 * holds a SKILL.md, with the files beside and below it. With no SKILL.md, the selection is read as one unit.
 */
export function analyze(files: SourceFile[], root: string): Label {
  const readable = files.filter((f) => within(f.path, root) && READABLE.test(f.path) && !SKIP_DIR.test(f.path));
  const skillFiles = readable.filter((f) => basename(f.path).toLowerCase() === 'skill.md').sort((a, b) => order(a.path, b.path));
  if (!skillFiles.length) return { engine: ENGINE, skills: readable.length ? [labelSkill(root, readable, undefined)] : [] };
  const dirs = skillFiles.map((f) => dirname(f.path));
  const owner = (path: string) => dirs.filter((d) => within(path, d)).sort((a, b) => b.length - a.length)[0];
  return {
    engine: ENGINE,
    skills: skillFiles.map((skillFile) => {
      const dir = dirname(skillFile.path);
      return labelSkill(dir, readable.filter((f) => owner(f.path) === dir), skillFile);
    }),
  };
}
