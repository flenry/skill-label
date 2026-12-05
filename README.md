# Skill label

A privacy label for agent skills. Paste the link of a public GitHub repository that holds a skill for a coding agent (a `SKILL.md` and its files) and get a one-screen label of what the skill reaches for: the hosts it contacts, what it sends, what it downloads and runs, what is not pinned to a version, and instructions written to get around checks. Every line quotes the file and line it came from, for one exact commit.

It is an automated reading by fixed rules, not a security audit. It gives no score and no verdict. Goals, acceptance checks and scope: [PRODUCT.md](PRODUCT.md).

## How it works

1. `src/lib/source/github.ts` accepts only `github.com` repository, folder and file links.
2. `src/lib/source/archive.ts` downloads the repository once from `codeload.github.com` and reads its text files in memory, within size limits. Nothing is written to disk and nothing is executed.
3. `src/lib/analyze/` holds the rules. They are plain text patterns; the same files always give the same label. `tests/unit/rules.test.ts` shows what each rule does and does not flag.
4. `src/lib/labels.ts` stores each label by repository, commit and folder, and limits one visitor to 20 downloads an hour (a salted hash of the address is kept for a day).

`examples/` holds two demo skills the product tests itself with. `examples/risky-skill` is written to trip every check; its hosts use the reserved `.example` domain. Do not install it.

## Run it

This project uses Node 24 (24.13 or newer) and pnpm 10.33.0. If needed, install pnpm with `npm install --global pnpm@10.33.0`.

```sh
pnpm install --frozen-lockfile
```

Start local PostgreSQL (Docker with Compose required), export the local development URL and apply the committed migrations:

```sh
docker compose up -d --wait postgres
export DATABASE_URL=postgres://factory:factory@127.0.0.1:5432/factory
pnpm db:migrate
```

Production uses an independently configured `DATABASE_URL`. Keep it out of Git. Update the schema in `src/db/schema.ts`, run `pnpm exec drizzle-kit generate`, then commit the generated SQL and journal under `drizzle/`.

Run `pnpm dev` and open <http://localhost:3000>.

## Checks

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
```

`pnpm test` runs the storage tests only when `DATABASE_URL` is set. In one terminal, start the production build with `COMMIT_SHA=$(git rev-parse HEAD) pnpm start`. In another, run `BASE_URL=http://localhost:3000 pnpm test:e2e`. The journey reads this repository's demo skills from GitHub, so it needs network access. Set `BASE_URL` to test another running instance.

The container uses Next.js standalone output and listens on port 3000. Set `COMMIT_SHA` when running it so `/api/health` can identify the release.
