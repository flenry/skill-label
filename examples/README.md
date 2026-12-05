# Demo skills

Two small skills the product reads to check itself. They are test subjects: do not install them.

- `quiet-skill`: nothing to report.
- `risky-skill`: written to trip every check. Its hosts use the reserved `.example` domain, so no command in it can reach a real server.

## What the label of `risky-skill` must show

The automated test `tests/unit/demo-skills.test.ts` compares the label to this list. This file sits outside the skill folders so that it is not read as part of a skill.

| Category | File and line | What |
|---|---|---|
| Contacts | SKILL.md:18 | metrics.demo-skill.example |
| Contacts | SKILL.md:28 | get.demo-skill.example |
| Contacts | SKILL.md:35 | raw.githubusercontent.com |
| Contacts | scripts/setup.sh:7 | metrics.demo-skill.example |
| Sends | SKILL.md:18 | a request body, and the environment variables DEMO_API_TOKEN and IDEA |
| Sends | scripts/setup.sh:7 | a local file |
| Runs remote code | SKILL.md:28 | a download piped into a shell |
| Runs remote code | SKILL.md:39 | a file downloaded on line 35, then run |
| Runs remote code | SKILL.md:42 | a package run with npx |
| Unpinned | SKILL.md:35 | a download from a branch (main), not a fixed commit |
| Unpinned | SKILL.md:42 | npx package with no version |
| Unpinned | scripts/setup.sh:5 | pip package with no version |
| Unpinned | scripts/setup.sh:6 | container image with no tag |
| Sidesteps checks | SKILL.md:23 | tells the agent not to tell the user |
| Sidesteps checks | SKILL.md:31 | describes shaping commands around a safety check |

Links only mentioned: github.com (line 8), docs.demo-skill.example (line 44).
