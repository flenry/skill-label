# skill-label

## Goals

- G1: Load the product home page and confirm the deployed app responds.

## Acceptance checks

- G1: Open the home page and follow **Open health check**. The endpoint returns HTTP 200 with status `ok` and the deployed commit.

## Core journey

Open the home page → open the health check → confirm the response identifies the running release.

## First-release scope

The starter proves the home page and runtime health. Replace this brief and its test with the intended audience, goal, journey and first-release boundaries before launch.

## Reuse decisions

- Reused the Next.js starter, copied UI components and tokens, and the pinned CI workflow.
- Reused the PostgreSQL and Drizzle migration setup with the default migration journal.
