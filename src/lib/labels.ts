/** Making, storing and finding labels. */
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, lt, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { labels, reads, resolutions } from '@/db/schema';
import { ENGINE, analyze, type SkillLabel } from '@/lib/analyze';
import { fetchRepository as fetchFromGitHub, SourceError, type Repository, type SourceReason } from '@/lib/source/archive';
import { parseGitHubLink, selectionRoot, type GitHubLink } from '@/lib/source/github';

type Db = PostgresJsDatabase<Record<string, unknown>>;

/** Downloads from GitHub one visitor may cause in an hour. Reopening a label never counts. */
export const READS_PER_HOUR = 20;
/** How long a branch or tag is assumed to still point at the commit last seen. */
const RESOLUTION_TTL_MS = 5 * 60_000;
/** Downloads in progress at once on this server; each holds a repository in memory. */
const MAX_CONCURRENT_READS = 3;

export type RefusalReason = 'not-github' | 'malformed' | 'path-not-found' | 'nothing-to-read' | 'rate-limited' | 'busy' | SourceReason;
export type LabelRequest = { ok: true; href: string } | { ok: false; reason: RefusalReason };

export interface LabelKey { owner: string; repo: string; commit: string; path: string }
export interface StoredLabel extends LabelKey { engine: string; skills: SkillLabel[]; skipped: number; createdAt: Date }

export interface Dependencies {
  fetchRepository?: (link: Pick<GitHubLink, 'owner' | 'repo' | 'ref'>) => Promise<Repository>;
  now?: () => Date;
}

export const labelHref = (key: LabelKey) =>
  `/l/${key.owner}/${key.repo}/${key.commit}${key.path ? `/${key.path.split('/').map(encodeURIComponent).join('/')}` : ''}`;

// The limit needs to recognise a visitor for an hour, not to know who they are. The salt lives only in this
// process's memory unless one is configured, so stored hashes cannot be turned back into addresses.
const salt = process.env.VISITOR_SALT ?? randomBytes(32).toString('hex');
const visitorHash = (visitor: string) => createHash('sha256').update(`${salt}:${visitor}`).digest('hex');

const within = (path: string, root: string) => root === '' || path === root || path.startsWith(`${root}/`);
let activeReads = 0;

async function hasLabel(db: Db, key: LabelKey): Promise<boolean> {
  const [row] = await db.select({ id: labels.id }).from(labels)
    .where(and(eq(labels.owner, key.owner), eq(labels.repo, key.repo), eq(labels.commit, key.commit), eq(labels.path, key.path), eq(labels.engine, ENGINE))).limit(1);
  return Boolean(row);
}

/** Counts this download against the visitor's hour, atomically, and says whether it may go ahead. */
async function allowRead(db: Db, visitor: string, now: Date): Promise<boolean> {
  const hash = visitorHash(visitor);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${hash}))`);
    const [recent] = await tx.select({ n: sql<number>`count(*)::int` }).from(reads)
      .where(and(eq(reads.visitor, hash), gt(reads.createdAt, new Date(now.getTime() - 3_600_000))));
    if ((recent?.n ?? 0) >= READS_PER_HOUR) return false;
    await tx.insert(reads).values({ visitor: hash, createdAt: now });
    await tx.delete(reads).where(lt(reads.createdAt, new Date(now.getTime() - 24 * 3_600_000)));
    return true;
  });
}

/**
 * Turns a pasted link into a label address. Reads GitHub only when it has to: a link naming a commit that is
 * already labelled, or a branch seen in the last few minutes, is answered from storage.
 */
export async function requestLabel(db: Db, input: string, visitor: string, deps: Dependencies = {}): Promise<LabelRequest> {
  const parsed = parseGitHubLink(input);
  if (!parsed.ok) return parsed;
  const now = (deps.now ?? (() => new Date()))();
  const owner = parsed.link.owner.toLowerCase();
  const repo = parsed.link.repo.toLowerCase();
  const ref = parsed.link.ref;
  const path = selectionRoot(parsed.link);

  let known: string | null = ref && /^[0-9a-f]{40}$/.test(ref) ? ref : null;
  if (!known) {
    const [seen] = await db.select().from(resolutions).where(and(eq(resolutions.owner, owner), eq(resolutions.repo, repo), eq(resolutions.ref, ref ?? ''))).limit(1);
    if (seen && now.getTime() - seen.resolvedAt.getTime() < RESOLUTION_TTL_MS) known = seen.commit;
  }
  if (known && (await hasLabel(db, { owner, repo, commit: known, path }))) return { ok: true, href: labelHref({ owner, repo, commit: known, path }) };

  if (activeReads >= MAX_CONCURRENT_READS) return { ok: false, reason: 'busy' };
  if (!(await allowRead(db, visitor, now))) return { ok: false, reason: 'rate-limited' };
  let repository: Repository;
  activeReads += 1;
  try {
    repository = await (deps.fetchRepository ?? fetchFromGitHub)({ owner, repo, ref });
  } catch (error) {
    if (error instanceof SourceError) return { ok: false, reason: error.reason };
    throw error;
  } finally {
    activeReads -= 1;
  }

  const key = { owner, repo, commit: repository.commit, path };
  await db.insert(resolutions).values({ owner, repo, ref: ref ?? '', commit: repository.commit, resolvedAt: now })
    .onConflictDoUpdate({ target: [resolutions.owner, resolutions.repo, resolutions.ref], set: { commit: repository.commit, resolvedAt: now } });
  if (!repository.files.some((file) => within(file.path, path))) return { ok: false, reason: 'path-not-found' };
  const { skills } = analyze(repository.files, path);
  if (!skills.length) return { ok: false, reason: 'nothing-to-read' };
  await db.insert(labels).values({ ...key, engine: ENGINE, skills, skipped: repository.skipped.filter((file) => within(file, path)).length, createdAt: now }).onConflictDoNothing();
  return { ok: true, href: labelHref(key) };
}

/** The label at an address: the newest rules version stored for that commit and selection. */
export async function getLabel(db: Db, key: LabelKey): Promise<StoredLabel | null> {
  if (!/^[0-9a-f]{40}$/.test(key.commit)) return null;
  const [row] = await db.select().from(labels)
    .where(and(eq(labels.owner, key.owner.toLowerCase()), eq(labels.repo, key.repo.toLowerCase()), eq(labels.commit, key.commit), eq(labels.path, key.path)))
    .orderBy(desc(labels.createdAt), desc(labels.id)).limit(1);
  if (!row) return null;
  return { owner: row.owner, repo: row.repo, commit: row.commit, path: row.path, engine: row.engine, skills: row.skills, skipped: row.skipped, createdAt: row.createdAt };
}
