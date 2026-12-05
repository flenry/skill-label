import type { RefusalReason } from './labels';

/** What the visitor reads when a link is refused. Each says what happened and that no label was made. */
export const REFUSALS: Record<RefusalReason, string> = {
  'not-github': 'That link is not on github.com. Skill label reads public GitHub repositories only.',
  malformed: 'That is not a link to a GitHub repository, folder or file. It should look like https://github.com/owner/repository.',
  'not-found': 'GitHub has no public repository, branch or tag at that link. Private repositories cannot be read.',
  'path-not-found': 'The repository is there, but that folder or file is not in it.',
  'nothing-to-read': 'There are no text files to read at that link.',
  'too-large': 'That repository is over the limit of a 25 MB download or 5,000 files, so it was not read.',
  'github-unavailable': 'GitHub did not answer. Nothing was read. Try again in a minute.',
  unreadable: 'GitHub answered with something that is not a repository archive. Nothing was read.',
  'rate-limited': 'You have reached the limit of 20 new readings an hour. Labels already made stay open. Try again later.',
  busy: 'Several repositories are being read right now. Try again in a few seconds.',
};

export const isRefusal = (value: string | undefined): value is RefusalReason => Boolean(value) && Object.hasOwn(REFUSALS, value!);
