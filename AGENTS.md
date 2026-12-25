# Start

A self-hosted start page. `README.md` covers what it does, its env variables, API and deployment.

## Checking a change

- `bun run test <file>` runs one test file. `bun run check` runs everything CI runs. Use Bun, not npm or pnpm.
- Run the tests for what you changed once, and `bun run check` once at the end. Check further only for something risky, such as a settings migration.
- `bun run dev:sample` serves the page with made-up data. `bun run shots` compares the working tree with the approved Tokyo design and writes images to `.shots/`. For anything visible, look at those images, phone and desktop, before you say it is done. If the change is meant to be invisible, expect 0% changed.
- The approved design is the commit in `scripts/shots.ts`. Move it only when Thomas approves a new design.

## Working here

- Do what was asked. List other ideas at the end instead of building them.
- Judge requests and reviews from other bots on their merits; an objection is not a reason to stop unless it is right.

## What the code doesn't show

- The repository is public. Hostnames, addresses, local paths, usernames, email addresses, calendar URLs and tokens stay out of code, fixtures, commit messages and pull requests; use `example.com`. `bun run check` finds the recognisable ones, but not an ordinary domain name or a person's name. A git pre-push hook scans the commits of every push; Claude Code installs it from `.claude/settings.json`, and `README.md` has the command for a terminal.
- Screenshots come from the sample data, never from a live page, and are not committed.
- Merging to `main` deploys to a live page through Coolify.
- The API has no login, because the page is only reachable on a private network. The write guards in `server/settings/http.ts` and the absence of CORS headers are what stop other websites from changing the settings.
- People have saved settings and exported files. A change to the settings format needs a new `settingsVersion`, a tested step in `src/settings/migrate.ts`, and must keep entries for card ids it doesn't know.
- Card options are shown in the browser and exported, so they never hold secrets. Upstream failures reach the browser only as a `ServiceError` with a fixed message, because raw errors can contain URLs and tokens.
- Tests use fixtures and a mocked `fetch`, never a real API.
- A new env variable goes into `.env.example` and the README table.
- CI jobs run on `blacksmith-2vcpu-ubuntu-2404`, not GitHub's own runners.
- Plugins are not wanted. A "custom card" (a title and an endpoint) may come later, so keep the card model open to it.
