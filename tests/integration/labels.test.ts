import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { READS_PER_HOUR, getLabel, labelHref, requestLabel } from '@/lib/labels';
import { readArchive, SourceError } from '@/lib/source/archive';

// Runs against a real Postgres (CI provides DATABASE_URL; locally `docker compose up -d`).
const url = process.env.DATABASE_URL;
const client = url ? postgres(url, { max: 6 }) : undefined;
const db = client ? drizzle(client) : undefined;

const archive = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'repo.tar.gz'));
const COMMIT = 'eb6fbd2811ec5b2ab88f85c9ee4e0ace842bac2e';

let n = 0;
const unique = () => `${process.pid}-${Date.now()}-${n++}`;
/** A stand-in for GitHub that serves the fixture archive and counts downloads. */
function github() {
  const downloads: string[] = [];
  return {
    downloads,
    fetchRepository: async (link: { owner: string; repo: string; ref: string | null }) => {
      downloads.push(`${link.owner}/${link.repo}@${link.ref ?? 'HEAD'}`);
      if (link.repo.startsWith('missing')) throw new SourceError('not-found');
      return readArchive(new Response(archive).body!);
    },
  };
}

describe.skipIf(!url)('labels against Postgres', () => {
  beforeAll(async () => { await migrate(db!, { migrationsFolder: 'drizzle' }); });
  afterAll(async () => { await client?.end(); });

  it('G1/G4: labels a folder at its commit, stores it, and gives the same address for the same link', async () => {
    const gh = github();
    const repo = `repo-${unique()}`;
    const first = await requestLabel(db!, `https://github.com/Acme/${repo}/tree/main/skills/alpha`, unique(), gh);
    expect(first).toEqual({ ok: true, href: `/l/acme/${repo}/${COMMIT}/skills/alpha` });

    const label = (await getLabel(db!, { owner: 'acme', repo, commit: COMMIT, path: 'skills/alpha' }))!;
    expect(label.skills.map((s) => s.name)).toEqual(['alpha']);
    expect(label.skills[0]!.findings.map((f) => `${f.category} ${f.file}:${f.line}`)).toEqual([
      'contacts skills/alpha/SKILL.md:6', 'runs-remote-code skills/alpha/SKILL.md:6', 'unpinned skills/alpha/scripts/run.sh:2',
    ]);
    expect(label.createdAt).toBeInstanceOf(Date);
    expect(label.skipped).toBe(0); // the skipped image is outside this folder

    // Same link again, moments later: same address, and GitHub is not read a second time.
    const again = await requestLabel(db!, `https://github.com/acme/${repo}/tree/main/skills/alpha/`, unique(), gh);
    expect(again).toEqual(first);
    expect(gh.downloads).toHaveLength(1);
    expect(await getLabel(db!, { owner: 'acme', repo, commit: COMMIT, path: 'skills/alpha' })).toEqual(label);
  });

  it('G1: a SKILL.md link labels its folder, and a repository link labels every skill', async () => {
    const gh = github();
    const repo = `repo-${unique()}`;
    expect(await requestLabel(db!, `https://github.com/acme/${repo}/blob/main/skills/beta/SKILL.md`, unique(), gh)).toEqual({ ok: true, href: `/l/acme/${repo}/${COMMIT}/skills/beta` });
    expect(await requestLabel(db!, `https://github.com/acme/${repo}`, unique(), gh)).toEqual({ ok: true, href: `/l/acme/${repo}/${COMMIT}` });
    const whole = (await getLabel(db!, { owner: 'acme', repo, commit: COMMIT, path: '' }))!;
    expect(whole.skills.map((s) => s.name)).toEqual(['alpha', 'beta']);
    expect(whole.skipped).toBe(1);
  });

  it('G4: a link that names the commit needs no download once its label exists', async () => {
    const gh = github();
    const repo = `repo-${unique()}`;
    const link = `https://github.com/acme/${repo}/tree/${COMMIT}/skills/alpha`;
    await requestLabel(db!, link, unique(), gh);
    await requestLabel(db!, link, unique(), gh);
    expect(gh.downloads).toHaveLength(1);
  });

  it('G5: refuses bad links and missing things with a reason, and stores no label', async () => {
    const gh = github();
    const repo = `repo-${unique()}`;
    const visitor = unique();
    expect(await requestLabel(db!, 'https://gitlab.com/acme/thing', visitor, gh)).toEqual({ ok: false, reason: 'not-github' });
    expect(await requestLabel(db!, 'skills please', visitor, gh)).toEqual({ ok: false, reason: 'malformed' });
    expect(gh.downloads).toHaveLength(0);
    expect(await requestLabel(db!, `https://github.com/acme/missing-${repo}`, visitor, gh)).toEqual({ ok: false, reason: 'not-found' });
    expect(await requestLabel(db!, `https://github.com/acme/${repo}/tree/main/no/such/folder`, visitor, gh)).toEqual({ ok: false, reason: 'path-not-found' });
    expect(await getLabel(db!, { owner: 'acme', repo, commit: COMMIT, path: 'no/such/folder' })).toBeNull();
    expect(await getLabel(db!, { owner: 'acme', repo, commit: 'not-a-commit', path: '' })).toBeNull();
  });

  it(`G5: the ${READS_PER_HOUR + 1}st read of GitHub in an hour from one visitor is refused; others are not affected`, async () => {
    const gh = github();
    const visitor = unique();
    const start = new Date('2027-01-01T10:00:00Z');
    for (let i = 0; i < READS_PER_HOUR; i++) {
      const result = await requestLabel(db!, `https://github.com/acme/limit-${unique()}`, visitor, { ...gh, now: () => new Date(start.getTime() + i * 1000) });
      expect(result.ok, `read ${i + 1}`).toBe(true);
    }
    const at = (minutes: number) => ({ ...gh, now: () => new Date(start.getTime() + minutes * 60_000) });
    expect(await requestLabel(db!, `https://github.com/acme/limit-${unique()}`, visitor, at(30))).toEqual({ ok: false, reason: 'rate-limited' });
    expect(gh.downloads).toHaveLength(READS_PER_HOUR);
    expect((await requestLabel(db!, `https://github.com/acme/limit-${unique()}`, unique(), at(30))).ok).toBe(true);
    expect((await requestLabel(db!, `https://github.com/acme/limit-${unique()}`, visitor, at(61))).ok).toBe(true);
  });

  it('builds label addresses', () => {
    expect(labelHref({ owner: 'o', repo: 'r', commit: COMMIT, path: '' })).toBe(`/l/o/r/${COMMIT}`);
    expect(labelHref({ owner: 'o', repo: 'r', commit: COMMIT, path: 'a b/c' })).toBe(`/l/o/r/${COMMIT}/a%20b/c`);
  });
});
