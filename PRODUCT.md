# Skill label

A privacy label for agent skills, read before you install them. Paste a link to a public GitHub repository that holds a skill or plugin for a coding agent (a `SKILL.md` and its files). You get a one-screen label of what the skill tells an agent to do with the outside world, each line backed by the exact file and line it came from.

Why: a skill is plain text that tells an agent to run commands. Almost nobody reads it before installing, so data can leave the machine and remote code can run without anyone having decided that.

## Goals

- **G1 Label from a link.** Pasting a public GitHub link (a repository, a folder in it, or a single skill file) produces a label for the exact commit that was read.
- **G2 Findings with evidence.** For each skill found, the label lists findings in five categories, each quoting the file, line number and text it is based on, with a link to that line on GitHub at that commit:
  1. **Contacts**: hosts the skill's commands or scripts connect to.
  2. **Sends**: data those commands send out (request bodies, uploaded files, environment variables).
  3. **Runs remote code**: downloads that are executed (piped into a shell, downloaded then run, or run through a package runner).
  4. **Unpinned**: downloads and installs with no fixed version or commit, so what runs can change later.
  5. **Sidesteps checks**: instructions written to avoid the agent's or the user's safety checks or to keep the user uninformed.
- **G3 Honest about what it is.** Links that are only mentioned (documentation, examples) are listed separately and never counted as contacts. A skill with no findings says so and says what was checked. The label gives no "safe" or "dangerous" verdict and no score, and every label states that it is an automated reading by fixed rules, not a security audit.
- **G4 A label you can share and trust to stay put.** Every label has a permanent address that names the commit. Reading the same commit again gives the same label. A newer commit gets a new label and the old one stays. The page shows the commit, when it was read and the rules version.
- **G5 Safe to run in public.** Only public `github.com` repositories are read. Nothing from a repository is ever executed. Oversized repositories, unsupported links and missing repositories are refused with a clear message. One visitor cannot make the product read GitHub more than 20 times an hour; opening labels that already exist is not limited.

## Acceptance checks

- G1: On the home page, paste the link to this repository's own demo skill (`examples/risky-skill`) and press **Read skill**. A label page opens showing the repository, the folder, and a 40-character commit. A link to a single `SKILL.md` and a link to the whole repository also produce labels.
- G2: The demo skill's label shows at least one finding in each of the five categories, and each finding shows `SKILL.md` or the script's name, a line number and the quoted line; following a finding's link opens that line on GitHub at the labelled commit. The expected findings for the demo skill are listed in `examples/README.md` and an automated test compares the label to them.
- G3: The demo skill's documentation link appears under "Links only mentioned" and not under Contacts. The label of `examples/quiet-skill` says "Nothing found by these checks" and lists the checks. No label gives a verdict ("safe", "unsafe", "dangerous", "malicious") or a score. Every label page carries the "automated reading, not a security audit" note.
- G4: Opening the label's address in a new browser shows the same label without reading GitHub again. Pasting the same link again returns the same address. The address contains the commit.
- G5: A link to another site, a link to a repository that does not exist, and a malformed link each show a specific message and create no label. An automated test covers the size limits and the hourly limit (the 21st read of GitHub in an hour from one address is refused).

## Core journey

Open the home page → paste the link to the demo skill → the label opens with findings in all five categories → follow one finding to the quoted line on GitHub → reopen the label by its permanent address → paste an unsupported link and read the refusal. (`tests/e2e/core-journey.spec.ts`, run against the candidate release and the live site.)

## First-release scope

In: public GitHub repositories; skills identified by a `SKILL.md` (any folder holding one, with the files beside it); fixed rules; permanent label pages; the factory's Hairline theme; works without JavaScript.

Not in the first release: private repositories; a GitHub app that re-reads on every change; team rules that block installs; marketplace names; reading skills from other hosts; AI-assisted reading. Rules read commands and scripts as text: they do not run anything and can miss behaviour that is assembled at run time; the label says so.

Privacy: the product stores the label (repository, path, commit, findings) and, for the hourly limit, a salted hash of the visitor's address that is deleted after a day. Nothing else.

## Reuse decisions

- Reused: the factory Next.js + Postgres starter, the copied UI kit with the Hairline theme and its bundled Inter typeface, the hosted accessibility gate, the pinned factory CI workflow, `factory provision` for the VM, and the factory's exe.dev preview address (no custom domain yet).
- Created in the product: reading a GitHub archive, the label rules, label pages (product-specific). Candidate to move into the factory if another product needs it: the hashed per-visitor hourly limit.
