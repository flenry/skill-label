import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Signalling pid -1, pid 0 or a negative pid (a whole process group) stops far more than this product: on a shared
// development machine it once quit every application. It is never allowed, in any tracked file, in any form, with no
// allowlist; stop the processes you started, one recorded PID at a time. The samples below are strings for the
// detector only; nothing runs them.
const root = join(import.meta.dirname, '..', '..');
const SELF = 'tests/unit/no-mass-kill.test.ts';
const SHELL_END = /[;|&)`\n]/;

function massKill(line: string): boolean {
  // Node, Python and friends: kill(-…), kill(0…), killpg(…).
  if (/\bkill(?:pg)?\s*\(\s*(?:-|['"]-|0\s*[,)])/.test(line) || /\bkillpg\b/.test(line)) return true;
  // Shell: kill [one signal option] [--] target…, where a target is -N, -$x, -$(…) or 0, in command position.
  for (const match of line.matchAll(/(?:^\s*|[;&|({`]\s*|\$\(\s*|(['"])\s*|\b(?:sudo|exec|xargs|nohup|command|env|time|then|do|else)\s+)kill\s+/g)) {
    let rest = line.slice(match.index! + match[0].length);
    if (match[1]) rest = rest.split(match[1])[0]!;
    rest = rest.split(SHELL_END)[0]!;
    const tokens = rest.trim().split(/\s+/).filter(Boolean).map((token) => token.replace(/^["']|["']$/g, ''));
    let i = 0;
    if (tokens[i] === '-s' || tokens[i] === '-n') i += 2;
    else if (/^-(?:[A-Za-z]+|\d+)$/.test(tokens[i] ?? '')) i += 1;
    if (tokens[i] === '--') i += 1;
    for (; i < tokens.length; i++) if (/^-[\d$(]/.test(tokens[i]!) || tokens[i] === '0') return true;
  }
  return false;
}

describe('the mass-kill detector', () => {
  it.each([
    'process.kill(-1);', 'process.kill(-1, "SIGTERM")', 'process.kill(-child.pid!, "SIGKILL")', 'process.kill( 0 )', 'process.kill(0, 9)',
    "process.kill('-1')", 'os.kill(-1, signal.SIGTERM)', 'os.killpg(pgid, 9)', 'kill -9 -1', 'kill -HUP -1', 'kill -- -1', 'kill -TERM -- -$pgid',
    'kill -INT -- -$(cat f2.pid)', 'kill -s TERM -$$', 'kill 0', 'kill -9 0', 'ssh vm "kill -9 -1"', 'x; kill -KILL -1 && y', 'kill "$a" -1',
  ])('flags %s', (line) => expect(massKill(line), line).toBe(true));
  it.each([
    'kill -TERM "$child" 2>/dev/null', 'kill -0 "$pid" 2>/dev/null', 'kill -9 "$pid"', 'kill -s TERM "$pid"', 'kill "$pid"',
    'kill "$server" 2>/dev/null', 'process.kill(child.pid!, "SIGKILL")', 'process.kill(pid, 0)',
    'docker kill is also not used', 'skill -1', 'kill-switch -1',
  ])('passes %s', (line) => expect(massKill(line), line).toBe(false));
});

describe('the repository', () => {
  it('signals no pid -1, pid 0 or process group in any tracked file, in any form (no allowlist)', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
      .filter((file) => file !== SELF)
      .filter((file) => !/(^|\/)(pnpm-lock\.yaml|.*\.(png|jpe?g|gif|webp|ico|woff2?|gz|zip|pdf))$/.test(file));
    const found: string[] = [];
    for (const file of files) {
      let text: string;
      try { text = readFileSync(join(root, file), 'utf8'); } catch { continue; }
      text.split('\n').forEach((line, index) => { if (massKill(line)) found.push(`${file}:${index + 1}: ${line.trim().slice(0, 120)}`); });
    }
    expect(found).toEqual([]);
  });
});
