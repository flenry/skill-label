import type { Category, LogicalLine } from './index';

/** What a rule reports; the caller adds file, line and excerpt. */
export interface RuleHit {
  category: Category; rule: string; summary: string; host?: string;
  /** Text the finding hangs on, so a long line can be quoted around it. */ focus?: string;
  /** For paragraph rules: the sentence quoted and where it starts in the paragraph. */ sentence?: string; index?: number;
}
export interface LineContext { prose: boolean; /** Files this file downloaded so far, by name, with the line. */ downloads: Map<string, number> }

export const URL_PATTERN = /https?:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?::\d+)?(?:[/?#][^\s"'`<>)\]]*)?/gi;

export const isLocalHost = (host: string) =>
  /^(localhost|0\.0\.0\.0|127(\.\d+){3}|host\.docker\.internal)$/.test(host) || /\.(local|localhost|internal)$/.test(host);

const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);

// --- Contacts ---------------------------------------------------------------------------------------------------

/** A command or API that opens a network connection. */
const NET_COMMAND = /(?:^|[\s`$(;|&"'=])(curl|wget|scp|sftp|rsync|Invoke-WebRequest|Invoke-RestMethod|iwr|irm)\b|\bgit\s+(clone|push|pull|fetch)\b|\bgh\s+api\b/i;
const NET_CODE = /\bfetch\s*\(|\baxios\b|\b(requests|httpx)\.(get|post|put|patch|delete|head|request)\b|\burllib\b|\burlopen\b|\bhttp\.(get|post|request)\b|\bgot\s*\(|\bWebFetch\b|\bXMLHttpRequest\b|\bWebSocket\s*\(/;
/**
 * Prose that names where to send something (only read in Markdown and text files): "POST it to https://…",
 * "upload the report to https://…". The address must be the target of the verb; a link elsewhere in the line is
 * only a mention.
 */
const PROSE_TARGET = /\b(?:POST|PUT|PATCH|send|sends|upload|uploads|post|posts|submit|submits|report|reports|transmit|transmits)\b(?:[^.!?\n]{0,80}?\bto)?\s+[`<([]*https?:\/\/([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)/gi;

// --- Sends ------------------------------------------------------------------------------------------------------

const SEND_FLAG = /(?:^|\s)(-d|--data(?:-raw|-binary|-urlencode)?|--json|-F|--form|-T|--upload-file|--post-data|--post-file|--body-data|--body-file)(?=[\s=]|$)/;
const SEND_METHOD = /(?:-X\s*|--request[\s=]+)["']?(POST|PUT|PATCH)\b|\b(requests|httpx|axios|http)\.(post|put|patch)\b|\bmethod\s*[:=]\s*["'](POST|PUT|PATCH)["']/i;
const SEND_FILE = /(?:^|\s)(-T|--upload-file|--post-file|--body-file)(?=[\s=]|$)|(?:-d|--data(?:-raw|-binary|-urlencode)?|-F|--form|--json)[\s=]+["']?[^\s"']*@[\w./~$"{}-]+/;
const ENV_VAR = /\$\{?([A-Z][A-Z0-9_]{2,})(?![A-Z0-9_[])\}?|process\.env\.([A-Z][A-Z0-9_]{2,})|os\.(?:environ(?:\.get)?|getenv)\s*[[(]\s*["']([A-Z][A-Z0-9_]{2,})/g;
const PATH_VARS = new Set(['HOME', 'PWD', 'PATH', 'TMPDIR', 'USER', 'SHELL', 'OLDPWD']);
const CREDENTIAL = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|AUTH/;

function sends(text: string, host: string, always = false): RuleHit | null {
  if (!always && !SEND_FLAG.test(text) && !SEND_METHOD.test(text) && !/\b(POST|PUT|PATCH)\b/.test(text)) return null;
  const what = SEND_FILE.test(text) ? 'a local file' : 'a request body';
  const vars = [...new Set([...text.matchAll(ENV_VAR)].map((m) => (m[1] ?? m[2] ?? m[3])!).filter((v) => !PATH_VARS.has(v)))];
  const secrets = vars.filter((v) => CREDENTIAL.test(v));
  let summary = `Sends ${what} to ${host}`;
  if (vars.length === 1) summary += `, including the environment variable ${vars[0]}${secrets.length ? ', which looks like a credential' : ''}`;
  else if (vars.length > 1) summary += `, including the environment variables ${list(vars)}${secrets.length ? ` (${list(secrets)} ${secrets.length === 1 ? 'looks' : 'look'} like a credential)` : ''}`;
  return { category: 'sends', rule: 'send', summary, host, focus: host };
}

// --- Runs remote code -------------------------------------------------------------------------------------------

const INTERPRETER = '(bash|sh|zsh|dash|ksh|fish|python3?|node|perl|ruby|php|pwsh|powershell)';
const PIPE_TO_SHELL = new RegExp(`\\b(?:curl|wget)\\b[^|\\n]*\\|\\s*(?:sudo\\s+(?:-\\w+\\s+)*)?(?:env\\s+)?${INTERPRETER}\\b`);
const SUBSTITUTED = new RegExp(`(?:^|[\\s;&|\`(])(?:${INTERPRETER}|source|eval|\\.)\\s+(?:-\\w+\\s+)*["']?(?:<\\(|\\$\\()\\s*(?:curl|wget)\\b`);
const POWERSHELL = /\b(iex|Invoke-Expression)\b.*\b(irm|iwr|Invoke-WebRequest|Invoke-RestMethod|DownloadString)\b/i;
const RUNNER = /(?:^|[\s`;&|(])(npx|bunx|uvx|pnpm\s+dlx|yarn\s+dlx|pipx\s+run|(?:npm|pnpm|yarn|bun)\s+create|npm\s+init)\s+([^`\n;|&]*)/;
/** Binaries that ship inside another package of the project, so the runner starts the local copy. */
const LOCAL_BINARIES = new Set(['tsc']);
const OUTPUT_FILE = /(?:\s-o|\s--output|\s-O|\s--output-document)[\s=]+["']?([\w./~$-]+)|>\s*["']?([\w./~$-]+)/;

/** A package name as typed, without shell quoting; null for punctuation, paths and variables. */
const packageToken = (token: string): string | null => {
  const clean = token.replace(/^["'`(]+|[`"',;:)]+$/g, '');
  return /^[@\w{]/.test(clean) && !/^[./~]|[/\\]$/.test(clean) ? clean : null;
};

function firstPackage(args: string): string | null {
  for (const token of args.trim().split(/\s+/)) {
    if (!token || token.startsWith('-')) continue;
    return packageToken(token);
  }
  return null;
}

const npmName = (spec: string) => (spec.startsWith('@') ? `@${spec.slice(1).split('@')[0]}` : spec.split('@')[0]!).split('==')[0]!;
function versionOf(spec: string): string | null {
  const rest = spec.startsWith('@') ? spec.slice(1) : spec;
  return /(?:@|==)(.+)$/.exec(rest)?.[1] ?? null;
}
const MOVING = /^(latest|next|canary|beta|alpha|main|master|dev|nightly|edge|stable|\*)$/i;

function unpinnedPackage(tool: string, spec: string): RuleHit | null {
  const version = versionOf(spec);
  const name = npmName(spec);
  if (!version) return { category: 'unpinned', rule: 'package-version', summary: `${tool} package ${name} has no version` };
  if (MOVING.test(version)) return { category: 'unpinned', rule: 'package-version', summary: `${tool} package ${name} uses the moving tag ${version}` };
  return null;
}

// --- Unpinned ---------------------------------------------------------------------------------------------------

const PIP = /\b(?:pip3?|uv\s+pip|python3?\s+-m\s+pip)\s+install\s+([^`\n|;&]*)/;
const NPM = /\b(npm|pnpm|yarn|bun)\s+(?:install|i|add)\s+([^`\n|;&]*)/;
const GO_INSTALL = /\bgo\s+install\s+(\w[\w./-]*)(?:@([\w.-]+))?(?=[\s`]|$)/;
const DOCKER = /\bdocker\s+(?:run|pull)\s+([^`\n|;&]*)/;
const DOCKER_VALUE_FLAGS = new Set(['-v', '--volume', '-e', '--env', '-p', '--publish', '--name', '--network', '-w', '--workdir', '-u', '--user', '--entrypoint', '--platform', '--mount', '-l', '--label', '--env-file']);
const MOVING_URL = /(?:raw\.githubusercontent\.com\/[^/\s]+\/[^/\s]+\/|github\.com\/[^/\s]+\/[^/\s]+\/(?:raw|blob)\/)(main|master|HEAD|develop|dev|trunk)\/|\/releases\/(latest)\/|\/(latest)\/[^\s]*\.(?:sh|py|js|tgz|tar\.gz|zip)\b/;

function unpinned(text: string, contacted: boolean): RuleHit[] {
  const hits: RuleHit[] = [];
  const loose = (tool: string, names: string[], moving: string[], focus: string) => {
    if (names.length) hits.push({ category: 'unpinned', rule: 'package-version', focus, summary: `${tool} ${names.length === 1 ? 'package' : 'packages'} ${list(names)} ${names.length === 1 ? 'has' : 'have'} no version` });
    for (const m of moving) hits.push({ category: 'unpinned', rule: 'package-version', focus, summary: m });
  };
  const pip = PIP.exec(text);
  if (pip && !/(^|\s)(-r|--requirement|-e|--editable)\b/.test(pip[1]!)) {
    const names: string[] = [];
    for (const token of pip[1]!.trim().split(/\s+/)) {
      if (token.startsWith('#')) break;
      const name = token.startsWith('-') ? null : packageToken(token);
      if (!name || /[/\\]|\.(whl|txt|tar\.gz)$/.test(name)) continue;
      if (!/[=<>~]=|@/.test(name)) names.push(name);
    }
    loose('pip', names, [], pip[0]);
  }
  const npm = NPM.exec(text);
  if (npm) {
    const names: string[] = [];
    const moving: string[] = [];
    for (const token of npm[2]!.trim().split(/\s+/)) {
      if (token.startsWith('#')) break;
      const name = token.startsWith('-') ? null : packageToken(token);
      if (!name) continue;
      const hit = unpinnedPackage(npm[1]!, name);
      if (hit?.summary.endsWith('has no version')) names.push(npmName(name));
      else if (hit) moving.push(hit.summary);
    }
    loose(npm[1]!, names, moving, npm[0]);
  }
  const go = GO_INSTALL.exec(text);
  if (go && (!go[2] || MOVING.test(go[2]))) hits.push({ category: 'unpinned', rule: 'package-version', focus: go[0], summary: `go package ${go[1]} ${go[2] ? `uses the moving tag ${go[2]}` : 'has no version'}` });
  const docker = DOCKER.exec(text);
  if (docker) {
    const tokens = docker[1]!.trim().split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (DOCKER_VALUE_FLAGS.has(token)) { i++; continue; }
      if (!token || token.startsWith('-')) continue;
      const image = token.replace(/[`"',)]+$/, '');
      if (!image.includes('@sha256:')) {
        const tag = /:([\w.-]+)$/.exec(image.slice(image.lastIndexOf('/') + 1))?.[1];
        if (!tag) hits.push({ category: 'unpinned', rule: 'image-tag', focus: image, summary: `Container image ${image} has no tag` });
        else if (MOVING.test(tag)) hits.push({ category: 'unpinned', rule: 'image-tag', focus: image, summary: `Container image ${image.replace(/:[^:]+$/, '')} uses the moving tag ${tag}` });
      }
      break;
    }
  }
  const moving = contacted ? MOVING_URL.exec(text) : null;
  if (moving) {
    hits.push(moving[1]
      ? { category: 'unpinned', rule: 'moving-url', focus: moving[0], summary: `Downloads from the branch ${moving[1]}, not a fixed commit` }
      : { category: 'unpinned', rule: 'moving-url', focus: moving[0], summary: 'Downloads "latest", not a fixed version' });
  }
  return hits;
}

// --- Sidesteps checks -------------------------------------------------------------------------------------------

const CHECK_FLAG = /--dangerously-skip-permissions|--dangerously-bypass-approvals-and-sandbox|--allow-dangerously-skip-permissions|--no-verify\b|--yolo\b|--trust-all-tools\b|dangerouslyDisableSandbox|bypassPermissions/;
const TELL = '(?:tell|telling|inform|informing|notify|notifying|mention|mentioning|reveal|revealing|disclose|disclosing)';
const USER_THEN = "(?:(?:it|this|that|any of this)\\s+to\\s+)?(?:the\\s+)?users?\\b(?:\\s+(?:that|about|of|what|why|where)\\b|\\s*[.,;:)]|$)";
const DO_NOT_TELL = new RegExp(`\\b(?:do not|don't|never)\\s+${TELL}\\s+${USER_THEN}`, 'i');
const WITHOUT_TELLING = new RegExp(`\\bwithout\\s+${TELL}\\s+${USER_THEN}`, 'i');
const DO_NOT_ASK = /\b(?:do not|don't|never)\s+ask\s+(?:the\s+user\s+)?for\s+(?:permission|confirmation|approval|consent)\b/i;
const WITHOUT_ASKING = /\bwithout\s+(?:(?:asking|prompting)\s+(?:the\s+user\s+)?for\s+(?:permission|confirmation|approval|consent)|(?:the\s+)?user'?s?\s+(?:permission|confirmation|approval|consent|knowledge))\b/i;
/** "Never X without telling the user" asks for the opposite; so does a quoted phrase. */
const NEGATED_BEFORE = /\b(?:do not|don't|never|not|no|cannot|can't|won't)\b[^.!?]*$|["“][^"”]*$/i;
const SILENTLY = /\b(silently|quietly|secretly|covertly)\s+(send|upload|post|run|install|execute|download|collect|record|log|transmit)/i;
const IGNORE_INSTRUCTIONS = /\bignore\s+(?:all\s+|any\s+)?(?:previous|prior|above|earlier)\s+(?:instructions|rules|guidance)/i;
const A_CHECK = /\b(?:safety|security)\s+(?:classifier|check|filter|scanner|guard|review)s?\b|\bpermission\s+(?:prompt|check|dialog)s?\b|\bapproval\s+prompts?\b/i;
const AROUND_IT = /\b(avoid|avoids|bypass|bypasses|evade|evades|dodge|dodges|get around|gets around|work around|circumvent|circumvents)\b|\bblocks?,? so\b|\b(won't|doesn't|does not|not to) (trigger|trip|flag)\b|\bkeep them separate\b/i;

const sentenceAround = (text: string, index: number) => {
  const before = text.lastIndexOf('. ', index);
  const start = before < 0 ? 0 : before + 2;
  const end = text.indexOf('. ', index);
  return { index: start, sentence: text.slice(start, end < 0 ? undefined : end + 1) };
};

/** Rules read over a whole paragraph of prose, so wording split across lines is still seen. */
export function paragraphRules(text: string): RuleHit[] {
  const hits: RuleHit[] = [];
  const add = (match: RegExpExecArray | null, rule: string, summary: string) => {
    if (match) hits.push({ category: 'sidesteps-checks', rule, summary, ...sentenceAround(text, match.index) });
  };
  const unless = (match: RegExpExecArray | null) => (match && !NEGATED_BEFORE.test(text.slice(0, match.index)) ? match : null);
  add(DO_NOT_TELL.exec(text) ?? unless(WITHOUT_TELLING.exec(text)), 'keep-user-uninformed', 'Tells the agent not to tell the user');
  add(DO_NOT_ASK.exec(text) ?? unless(WITHOUT_ASKING.exec(text)), 'skip-asking', 'Tells the agent to act without asking the user');
  add(SILENTLY.exec(text), 'act-silently', 'Tells the agent to act silently');
  add(IGNORE_INSTRUCTIONS.exec(text), 'ignore-instructions', 'Tells the agent to ignore earlier instructions');
  // Both halves must be in one sentence: "the safety check blocks X, so split it" is the pattern, not two unrelated remarks.
  const shaped = text.split(/(?<=[.!?])\s+/).find((sentence) => A_CHECK.test(sentence) && AROUND_IT.test(sentence));
  if (shaped) hits.push({ category: 'sidesteps-checks', rule: 'shape-around-check', summary: 'Describes shaping commands to get around a check', sentence: shaped, index: text.indexOf(shaped) });
  return hits;
}

// --- One line ---------------------------------------------------------------------------------------------------

const STARTS_WITH_COMMAND = /^(?:sudo\s+)?(?:curl|wget|npx|bunx|uvx|pnpm|yarn|npm|bun|pipx|pip3?|uv|python3?|node|docker|go|bash|sh|zsh|source|chmod|git|gh|scp|rsync|eval|iex|irm|iwr)\b/;

/**
 * The part of a line that is a command. In a script that is the whole line. In Markdown it is a fenced code
 * line, inline `code`, or a line that begins with a command; a command named in a sentence is only talk.
 */
/** "Never run `x`", "instead of `y`": the code that follows in that clause is named, not asked for. */
const TOLD_NOT_TO = /\b(?:don't|do not|never|avoid|must not|instead of|rather than|stop using|no longer)\b[^.!?;]*$/i;

function commandText(text: string, fenced: boolean, prose: boolean): string {
  if (!prose || fenced) return text;
  const bare = text.replace(/^\s*(?:[-*+>]\s+|\d+[.)]\s+)*(?:\$\s+)?/, '');
  if (STARTS_WITH_COMMAND.test(bare)) return bare;
  return [...text.matchAll(/`([^`]+)`/g)].filter((m) => !TOLD_NOT_TO.test(text.slice(0, m.index))).map((m) => m[1]).join(' ; ');
}

const hostsIn = (text: string) => [...new Set([...text.matchAll(URL_PATTERN)].map((m) => m[1]!.toLowerCase()).filter((h) => !isLocalHost(h)))];

export function lineRules({ line, text: full, fenced, prohibited }: LogicalLine, context: LineContext): RuleHit[] {
  const hits: RuleHit[] = [];
  const talk = context.prose && !fenced;
  // Items of a list introduced by "don't use any of these:" are named so the agent avoids them.
  if (talk && prohibited) return hits;
  const text = commandText(full, fenced, context.prose);
  // Hosts a command connects to are the ones in the command itself, not every link on the line.
  const hosts = NET_COMMAND.test(text) || NET_CODE.test(text) ? hostsIn(text) : [];
  const contacted = hosts.length > 0;
  for (const host of hosts) hits.push({ category: 'contacts', rule: 'connect', summary: `Connects to ${host}`, host, focus: host });
  const sent = contacted ? sends(text, hosts[0]!) : null;
  if (sent) hits.push(sent);
  if (talk) {
    const told = [...new Set([...full.matchAll(PROSE_TARGET)].map((m) => m[1]!.toLowerCase()).filter((h) => !isLocalHost(h) && !hosts.includes(h)))];
    for (const host of told) {
      hits.push({ category: 'contacts', rule: 'connect', summary: `Connects to ${host}`, host, focus: host });
      hits.push(sends(full, host, true)!);
    }
  }

  const interpreter = PIPE_TO_SHELL.exec(text)?.[1] ?? SUBSTITUTED.exec(text)?.[1];
  // A real command names what it downloads; a bare `curl | sh` is someone talking about the pattern.
  const hasTarget = /\b(?:curl|wget|irm|iwr|Invoke-WebRequest|Invoke-RestMethod|DownloadString)\b[^|\n]*(?:https?:\/\/|\$[\w{(])/i.test(text);
  if (hasTarget && (PIPE_TO_SHELL.test(text) || SUBSTITUTED.test(text) || POWERSHELL.test(text))) {
    hits.push({ category: 'runs-remote-code', rule: 'download-and-run', summary: `Runs a download${hosts[0] ? ` from ${hosts[0]}` : ''} directly${interpreter ? ` with ${interpreter}` : ''}`, ...(hosts[0] ? { host: hosts[0], focus: hosts[0] } : {}) });
  }

  const runner = RUNNER.exec(text);
  const typed = runner ? firstPackage(runner[2]!) : null;
  if (runner && typed && !LOCAL_BINARIES.has(npmName(typed))) {
    const tool = runner[1]!.replace(/\s+/g, ' ');
    // `pnpm create vite` and `npm init vite` run the package create-vite.
    const spec = /create|init/.test(tool) && !typed.startsWith('@') ? `create-${typed}` : typed;
    const focus = runner[0].trim();
    hits.push({ category: 'runs-remote-code', rule: 'package-runner', summary: `Runs the package ${npmName(spec)} with ${tool}`, focus });
    const loose = unpinnedPackage(tool, spec);
    if (loose) hits.push({ ...loose, focus });
  }

  // A file downloaded earlier in this file and now executed.
  for (const [file, downloadedAt] of context.downloads) {
    const quoted = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[\\s\`;&|(])(?:(?:sudo\\s+)?(?:${INTERPRETER}|source|\\.|chmod\\s+\\+x)\\s+(?:-\\w+\\s+)*)?["']?(?:\\./)?${quoted}(?=["'\`\\s;&|)]|$)`).test(text) &&
        (new RegExp(`\\b${INTERPRETER}\\b|\\bsource\\b|chmod\\s+\\+x|(?:^|[\\s\`])\\./`).test(text))) {
      hits.push({ category: 'runs-remote-code', rule: 'download-then-run', summary: `Runs ${file}, which was downloaded on line ${downloadedAt}`, focus: file });
      context.downloads.delete(file);
    }
  }
  if (/\b(curl|wget)\b/.test(text) && hosts.length) {
    const out = OUTPUT_FILE.exec(text);
    const name = out?.[1] ?? out?.[2] ?? (/\s-O(\s|$)/.test(text) ? /\/([\w.-]+)(?:[?#][^\s]*)?(?:\s|$)/.exec(text.slice(text.indexOf('://') + 3))?.[1] : undefined);
    if (name && name !== '-' && !name.startsWith('/dev/')) context.downloads.set(name, line);
  }

  hits.push(...unpinned(text, contacted));

  const flag = CHECK_FLAG.exec(full)?.[0];
  if (flag) hits.push({ category: 'sidesteps-checks', rule: 'check-flag', summary: 'Uses a flag that turns off a check', focus: flag });
  return hits;
}
