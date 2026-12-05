import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fetchRepository, readArchive, SourceError } from '@/lib/source/archive';

// A real `git archive` of a tiny repository (see tests/fixtures): two skills, a docs page and a binary file.
const archive = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'repo.tar.gz'));
const COMMIT = 'eb6fbd2811ec5b2ab88f85c9ee4e0ace842bac2e';
const stream = () => new Response(archive).body!;
const reason = (promise: Promise<unknown>) => promise.then(() => 'no error', (e: unknown) => (e instanceof SourceError ? e.reason : `unexpected ${String(e)}`));

describe('reading a repository archive', () => {
  it('returns the commit and the text files, without the top-level folder or binary files', async () => {
    const repo = await readArchive(stream());
    expect(repo.commit).toBe(COMMIT);
    expect(repo.files.map((f) => f.path).sort()).toEqual(['docs/README.md', 'skills/alpha/SKILL.md', 'skills/alpha/scripts/run.sh', 'skills/beta/SKILL.md']);
    expect(repo.files.find((f) => f.path === 'skills/beta/SKILL.md')!.text).toContain('Write a haiku.');
    expect(repo.skipped).toEqual(['docs/logo.png']);
  });

  it('refuses archives over the size limits instead of reading them', async () => {
    expect(await reason(readArchive(stream(), { maxArchiveBytes: 1000 }))).toBe('too-large');
    expect(await reason(readArchive(stream(), { maxFiles: 3 }))).toBe('too-large');
    expect(await reason(readArchive(stream(), { maxTextBytes: 100 }))).toBe('too-large');
    const one = await readArchive(stream(), { maxFileBytes: 60 });
    expect(one.files.map((f) => f.path)).not.toContain('skills/alpha/SKILL.md'); // an oversized file is skipped, not fatal
    expect(one.skipped).toEqual(['docs/logo.png', 'skills/alpha/SKILL.md']);
  });

  it('refuses something that is not a repository archive', async () => {
    expect(await reason(readArchive(new Response('not a tarball').body!))).toBe('unreadable');
  });
});

describe('fetching from GitHub', () => {
  const link = { owner: 'o', repo: 'r', ref: null, path: '', kind: 'repo' as const };

  it('asks only codeload.github.com, for the named ref, and never follows redirects', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetcher = async (url: string | URL | Request, init?: RequestInit) => { calls.push([String(url), init]); return new Response(archive); };
    const repo = await fetchRepository({ ...link, ref: 'v1.2' }, fetcher as typeof fetch);
    expect(repo.commit).toBe(COMMIT);
    expect(calls.map((c) => c[0])).toEqual(['https://codeload.github.com/o/r/tar.gz/v1.2']);
    expect(calls[0]![1]).toMatchObject({ redirect: 'error' });
    await fetchRepository(link, fetcher as typeof fetch);
    expect(calls[1]![0]).toBe('https://codeload.github.com/o/r/tar.gz/HEAD');
  });

  it('explains a missing or private repository and a GitHub failure', async () => {
    expect(await reason(fetchRepository(link, (async () => new Response('', { status: 404 })) as typeof fetch))).toBe('not-found');
    expect(await reason(fetchRepository(link, (async () => new Response('', { status: 503 })) as typeof fetch))).toBe('github-unavailable');
    expect(await reason(fetchRepository(link, (async () => { throw new TypeError('fetch failed'); }) as typeof fetch))).toBe('github-unavailable');
  });
});
