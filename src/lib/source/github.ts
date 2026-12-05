/** Reading a pasted link. Only public github.com repository, folder and file links are accepted. */

export interface GitHubLink {
  owner: string;
  repo: string;
  /** Branch, tag or commit named in the link; null means the default branch. */
  ref: string | null;
  /** Folder or file inside the repository; '' for the whole repository. */
  path: string;
  kind: 'repo' | 'tree' | 'blob';
}

export type LinkResult = { ok: true; link: GitHubLink } | { ok: false; reason: 'not-github' | 'malformed' };

const NAME = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,99})$/;
const SEGMENT = /^[A-Za-z0-9._@+ -]{1,200}$/;
const malformed: LinkResult = { ok: false, reason: 'malformed' };

export function parseGitHubLink(input: string): LinkResult {
  const text = input.trim();
  if (!text || text.length > 600 || /\s/.test(text)) return malformed;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(text);
  if (!hasScheme && !/^(www\.)?github\.com\//i.test(text)) return /^[\w-]+(\.[\w-]+)+\//.test(text) ? { ok: false, reason: 'not-github' } : malformed;
  let url: URL;
  try { url = new URL(hasScheme ? text : `https://${text}`); } catch { return malformed; }
  if (!['https:', 'http:'].includes(url.protocol) || !['github.com', 'www.github.com'].includes(url.hostname) || url.port || url.username) return { ok: false, reason: 'not-github' };

  // Work on the raw path so an encoded slash or a ".." cannot be smuggled through URL normalisation.
  const rawPath = /^[a-z]+:\/\/[^/]+(\/[^?#]*)?/i.exec(hasScheme ? text : `https://${text}`)?.[1] ?? '';
  if (/%2f|%5c|%2e|\\/i.test(rawPath)) return malformed;
  let segments: string[];
  try { segments = rawPath.split('/').filter(Boolean).map((s) => decodeURIComponent(s)); } catch { return malformed; }
  if (segments.some((s) => s === '.' || s === '..' || !SEGMENT.test(s))) return malformed;

  const [owner, repoRaw, kind, ref, ...rest] = segments;
  const repo = repoRaw?.replace(/\.git$/, '');
  if (!owner || !repo || !NAME.test(owner) || !NAME.test(repo)) return malformed;
  if (kind === undefined) return { ok: true, link: { owner, repo, ref: null, path: '', kind: 'repo' } };
  if ((kind !== 'tree' && kind !== 'blob') || !ref) return malformed;
  if (kind === 'blob' && !rest.length) return malformed;
  return { ok: true, link: { owner, repo, ref, path: rest.join('/'), kind } };
}

/** What to label: a link to a SKILL.md means its whole skill folder. */
export function selectionRoot(link: Pick<GitHubLink, 'kind' | 'path'>): string {
  if (link.kind === 'blob' && /(^|\/)skill\.md$/i.test(link.path)) return link.path.includes('/') ? link.path.slice(0, link.path.lastIndexOf('/')) : '';
  return link.path;
}

export const repositoryUrl = (owner: string, repo: string) => `https://github.com/${owner}/${repo}`;
/** Link to a line of a file at the labelled commit, so every finding can be checked at its source. */
export const sourceLineUrl = (owner: string, repo: string, commit: string, file: string, line: number, endLine?: number) =>
  `https://github.com/${owner}/${repo}/blob/${commit}/${file.split('/').map(encodeURIComponent).join('/')}?plain=1#L${line}${endLine && endLine > line ? `-L${endLine}` : ''}`;
export const treeUrl = (owner: string, repo: string, commit: string, path: string) =>
  `https://github.com/${owner}/${repo}/tree/${commit}${path ? `/${path.split('/').map(encodeURIComponent).join('/')}` : ''}`;
