/**
 * Downloads a repository from GitHub as one archive and reads its text files in memory. Nothing is written to
 * disk and nothing is executed. Limits are enforced while streaming, so an oversized repository is refused
 * without being read in full.
 */
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { extract } from 'tar-stream';
import type { SourceFile } from '@/lib/analyze';
import type { GitHubLink } from './github';

export type SourceReason = 'not-found' | 'too-large' | 'github-unavailable' | 'unreadable';
export class SourceError extends Error {
  constructor(readonly reason: SourceReason) { super(reason); this.name = 'SourceError'; }
}

export interface Limits {
  /** Compressed download. */ maxArchiveBytes: number;
  /** Uncompressed archive, guards against a decompression bomb. */ maxUnpackedBytes: number;
  maxFiles: number;
  /** A single file above this is skipped and counted. */ maxFileBytes: number;
  /** Total text kept for analysis. */ maxTextBytes: number;
  timeoutMs: number;
}
export const LIMITS: Limits = { maxArchiveBytes: 25_000_000, maxUnpackedBytes: 150_000_000, maxFiles: 5000, maxFileBytes: 512_000, maxTextBytes: 12_000_000, timeoutMs: 30_000 };

export interface Repository { commit: string; files: SourceFile[]; /** Paths of files left out for being too large or not text. */ skipped: string[] }

const limiter = (max: number) => {
  let seen = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      seen += chunk.length;
      done(seen > max ? new SourceError('too-large') : null, chunk);
    },
  });
};

export async function readArchive(body: ReadableStream<Uint8Array>, overrides: Partial<Limits> = {}): Promise<Repository> {
  const limits = { ...LIMITS, ...overrides };
  const files: SourceFile[] = [];
  let commit: string | null = null;
  let entries = 0;
  let textBytes = 0;
  const skipped: string[] = [];
  // GitHub (like `git archive`) records the commit in a global pax header: the first record of the archive.
  let head = Buffer.alloc(0);
  const readCommit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      if (head.length < 1024) {
        head = Buffer.concat([head, chunk]).subarray(0, 1024);
        const isGlobalHeader = head.length > 156 && head[156] === 0x67; // typeflag 'g'
        commit = (isGlobalHeader ? /\d+ comment=([0-9a-f]{40})\n/.exec(head.subarray(512).toString('latin1'))?.[1] : null) ?? commit;
      }
      done(null, chunk);
    },
  });
  // Stopping early: remember why, then abort the whole pipeline. Destroying one stream by hand would leave an
  // unhandled error on the entry being read.
  let failure: SourceError | null = null;
  const stop = new AbortController();
  const refuse = (reason: SourceReason) => { failure ??= new SourceError(reason); stop.abort(); };
  const tar = extract();
  tar.on('entry', (header, stream, next) => {
    stream.on('error', () => {});
    const path = header.name.split('/').slice(1).join('/');
    const wanted = header.type === 'file' && path !== '' && !path.split('/').includes('..');
    if (header.type === 'file' && ++entries > limits.maxFiles) { stream.resume(); refuse('too-large'); return; }
    if (!wanted || (header.size ?? 0) > limits.maxFileBytes) {
      if (wanted) skipped.push(path);
      stream.on('end', next).resume();
      return;
    }
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => {
      const data = Buffer.concat(chunks);
      if (data.includes(0)) skipped.push(path); // binary
      else {
        textBytes += data.length;
        if (textBytes > limits.maxTextBytes) { refuse('too-large'); return; }
        files.push({ path, text: data.toString('utf8') });
      }
      next();
    });
  });
  try {
    await pipeline(Readable.fromWeb(body as never), limiter(limits.maxArchiveBytes), createGunzip(), limiter(limits.maxUnpackedBytes), readCommit, tar, { signal: stop.signal });
  } catch (error) {
    if (failure) throw failure;
    if (error instanceof SourceError) throw error;
    if ((error as Error).name === 'AbortError' || (error as Error).name === 'TimeoutError') throw new SourceError('github-unavailable');
    throw new SourceError('unreadable');
  }
  if (!commit) throw new SourceError('unreadable');
  return { commit, files, skipped };
}

/** The only outbound request the product makes: one archive from codeload.github.com. */
export async function fetchRepository(link: Pick<GitHubLink, 'owner' | 'repo' | 'ref'>, fetcher: typeof fetch = fetch, overrides: Partial<Limits> = {}): Promise<Repository> {
  const limits = { ...LIMITS, ...overrides };
  const url = `https://codeload.github.com/${encodeURIComponent(link.owner)}/${encodeURIComponent(link.repo)}/tar.gz/${(link.ref ?? 'HEAD').split('/').map(encodeURIComponent).join('/')}`;
  let response: Response;
  try {
    response = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(limits.timeoutMs), headers: { 'user-agent': 'skill-label' } });
  } catch {
    throw new SourceError('github-unavailable');
  }
  if (response.status === 404) throw new SourceError('not-found');
  if (!response.ok || !response.body) throw new SourceError('github-unavailable');
  if (Number(response.headers.get('content-length') ?? 0) > limits.maxArchiveBytes) throw new SourceError('too-large');
  return readArchive(response.body, limits);
}
