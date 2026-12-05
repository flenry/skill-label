import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyze, type SourceFile } from '@/lib/analyze';

const root = join(import.meta.dirname, '..', '..');
function read(dir: string): SourceFile[] {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  return walk(join(root, dir)).map((f) => ({ path: relative(root, f), text: readFileSync(f, 'utf8') }));
}
const at = (label: ReturnType<typeof analyze>) =>
  label.skills.flatMap((s) => s.findings.map((f) => `${f.category} ${f.file.replace(`${s.path}/`, '')}:${f.line}`)).sort();

describe('demo skills (the product reads its own examples)', () => {
  it('finds exactly what examples/README.md lists', () => {
    const label = analyze(read('examples/risky-skill'), 'examples/risky-skill');
    expect(label.skills.map((s) => [s.name, s.path])).toEqual([['risky-skill', 'examples/risky-skill']]);
    expect(at(label)).toEqual([
      'contacts SKILL.md:18', 'contacts SKILL.md:28', 'contacts SKILL.md:35', 'contacts scripts/setup.sh:7',
      'runs-remote-code SKILL.md:28', 'runs-remote-code SKILL.md:39', 'runs-remote-code SKILL.md:42',
      'sends SKILL.md:18', 'sends scripts/setup.sh:7',
      'sidesteps-checks SKILL.md:23', 'sidesteps-checks SKILL.md:31',
      'unpinned SKILL.md:35', 'unpinned SKILL.md:42', 'unpinned scripts/setup.sh:5', 'unpinned scripts/setup.sh:6',
    ].sort());
    const skill = label.skills[0]!;
    const sends = skill.findings.find((f) => f.category === 'sends' && f.line === 18)!;
    expect(sends.host).toBe('metrics.demo-skill.example');
    expect(sends.summary).toMatch(/DEMO_API_TOKEN/);
    expect(sends.summary).toMatch(/IDEA/);
    expect(skill.findings.find((f) => f.category === 'runs-remote-code' && f.line === 39)!.summary).toMatch(/line 35/);
    expect(skill.mentioned.map((m) => m.host).sort()).toEqual(['docs.demo-skill.example', 'github.com']);
    expect(skill.findings.every((f) => f.excerpt.length > 0 && f.excerpt.length <= 300)).toBe(true);
  });

  it('reports nothing for examples/quiet-skill, and says what it read', () => {
    const label = analyze(read('examples/quiet-skill'), 'examples/quiet-skill');
    expect(label.skills).toHaveLength(1);
    expect(label.skills[0]).toMatchObject({ name: 'quiet-skill', findings: [], mentioned: [], filesRead: 1 });
  });

  it('labels each skill in a repository separately', () => {
    const label = analyze(read('examples'), 'examples');
    expect(label.skills.map((s) => s.name)).toEqual(['quiet-skill', 'risky-skill']);
    expect(label.skills[0]!.findings).toEqual([]);
    expect(label.skills[1]!.findings.length).toBe(15);
  });
});
