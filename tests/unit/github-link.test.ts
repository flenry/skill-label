import { describe, expect, it } from 'vitest';
import { parseGitHubLink, selectionRoot } from '@/lib/source/github';

describe('GitHub links', () => {
  it('reads a repository, a folder and a file link', () => {
    expect(parseGitHubLink('https://github.com/Flenry/Skill-Label')).toEqual({ ok: true, link: { owner: 'Flenry', repo: 'Skill-Label', ref: null, path: '', kind: 'repo' } });
    expect(parseGitHubLink(' github.com/o/r.git/ ')).toMatchObject({ ok: true, link: { owner: 'o', repo: 'r', kind: 'repo' } });
    expect(parseGitHubLink('https://github.com/o/r/tree/main/skills/alpha/')).toEqual({ ok: true, link: { owner: 'o', repo: 'r', ref: 'main', path: 'skills/alpha', kind: 'tree' } });
    expect(parseGitHubLink('https://github.com/o/r/blob/v1.2/skills/alpha/SKILL.md#L10')).toEqual({ ok: true, link: { owner: 'o', repo: 'r', ref: 'v1.2', path: 'skills/alpha/SKILL.md', kind: 'blob' } });
  });

  it('refuses other sites and links that are not a repository, folder or file', () => {
    for (const bad of ['https://gitlab.com/o/r', 'https://github.com.evil.dev/o/r', 'https://raw.githubusercontent.com/o/r/main/x', 'http://169.254.169.254/latest', 'file:///etc/passwd']) {
      expect(parseGitHubLink(bad), bad).toEqual({ ok: false, reason: 'not-github' });
    }
    for (const bad of ['', 'hello', 'https://github.com/o', 'https://github.com/o/r/issues/4', 'https://github.com/o/r/tree', 'https://github.com/o/../r', 'https://github.com/o/r/tree/main/../../x', 'https://github.com/o/r%2f..']) {
      expect(parseGitHubLink(bad), bad).toEqual({ ok: false, reason: 'malformed' });
    }
  });

  it('labels the whole skill folder when the link points at its SKILL.md', () => {
    expect(selectionRoot({ kind: 'blob', path: 'skills/alpha/SKILL.md' })).toBe('skills/alpha');
    expect(selectionRoot({ kind: 'blob', path: 'skills/alpha/scripts/run.sh' })).toBe('skills/alpha/scripts/run.sh');
    expect(selectionRoot({ kind: 'tree', path: 'skills' })).toBe('skills');
    expect(selectionRoot({ kind: 'repo', path: '' })).toBe('');
  });
});
