# Agent guidelines

Start is a self-hosted start page: React 19 + Vite 7 + Tailwind 4 in `src/`, a small Bun `node:http` server in `server/`. Bun manages dependencies (`bun.lock`); do not use npm or pnpm.

## Commands

- `bun install --frozen-lockfile` to install.
- `bun run dev` runs Vite with the API mounted (`vite.config.ts` plugs `server/middleware.ts` into the dev server).
- `bun run check` type-checks (`tsc`), `bun run test` runs Vitest, `bun run build` type-checks and builds `dist/`.
- `bun run start` serves `dist/` and `/api` (`server/index.ts`).
- Run `check`, `test` and `build` before pushing; CI runs the same.

## Layout

- `src/types/cards.ts`: card ids (`cardIds`, also the default order), payload types (`CardPayloads`), option types (`CardOptions`) and the `/api/cards` and `/api/dashboard` response types, shared by server and client. `src/types/dashboard.ts`: the payload of each card.
- `server/cards/`: the card model. `types.ts` defines a card (`ServerCardDefinition`, `ClientCardDefinition`); `<id>.ts` is one card; `index.ts` registers them all (`cardDefinitions`, typed so a missing card is a compile error); `registry.ts` runs them (configured check, options, timeout, fallback, cache); `cache.ts` is the in-memory stale-while-revalidate cache.
- `server/api.ts` and `server/middleware.ts`: `/api/cards`, `/api/dashboard` and `/api/dashboard/<id>`, all driven by the registry. Unconfigured cards are left out of the data endpoints. `X-Time-Zone` is canonicalised (`canonicalTimeZone`) and invalid zones are dropped. Every response carries the build id (`server/build-id.ts`); the client reloads once when it changes (`src/lib/build-id.ts`).
- `server/services/*.ts`: upstream clients (Coolify, CalDAV, currency, WaniKani, system). They take config and options as arguments (never read `process.env` directly) and throw on failure. Keep parsing in exported pure functions and test them in `server/services/__tests__/` with fixtures and a mocked `fetch`; tests never call real APIs.
- `server/services/shared.ts`: env helpers (`getEnv(name, env)`), `withTimeout`, and `ServiceError` for messages that are safe to show in the browser.
- `src/cards/registry.tsx`: the client registry, one component per card id. `src/components/dashboard/*-panel.tsx`: the card components; a server card's component takes `{ data }` (`CardProps<id>`, `null` while loading).
- `src/lib/settings.ts`: provisional client settings (theme, hidden cards; localStorage), validated on load and import. #33 replaces them.

## Adding a card

A card is one server file and one component, plus its types. The registries are typed as `{ [K in CardId]: ... }`, so after step 1 `bun run check` lists what is still missing.

1. `src/types/cards.ts`: add the id to `cardIds` (its position is the default order). For a card with server data, add its payload type to `CardPayloads` (define it in `src/types/dashboard.ts`, extending `SectionMeta`); add its options to `CardOptions` (`NoOptions` when it has none).
2. `server/cards/<id>.ts`: export a `ServerCardDefinition<'<id>'>` (or `ClientCardDefinition` for a browser-only card): `title`, `description`, `isConfigured(env)` (reads env only, no I/O), `options` (`noOptions`, or `defaults(env)` plus a defensive `parse`), `fetch(ctx)` (throws on failure, a `ServiceError` for a safe message; use `ctx.env`, `ctx.options`, `ctx.timeZone`, `ctx.signal`), `fallback(meta)`, `errorMessage`, `timeoutMs`, and `cache` (`{ ttlMs, staleMs }`, or `false` for live data). Put upstream calls in `server/services/<name>.ts` when they are more than a few lines.
3. `server/cards/index.ts`: add it to `cardDefinitions`.
4. `src/components/dashboard/<id>-panel.tsx` and `src/cards/registry.tsx`: the component and its entry (same `title` and `source` as the server; a test checks this).
5. Tests: `isConfigured`, option parsing and the payload mapping with a mocked `fetch` (see `server/cards/__tests__/` and the `loadCard` helper). New env variables go into `.env.example` and the README table.

The ai-dashboard usage card (#28) is the next card added this way. A future "custom card" (a title and an endpoint from settings) would be one more server card whose `fetch` reads the endpoint from its options; do not add runtime plugin loading.

## Public repository: secrets and personal data

This repository is public.

- Never commit tokens, passwords, hostnames, LAN or tailnet IPs, `*.ts.net` names, email addresses, usernames or calendar URLs, in code, tests, fixtures, docs or commit messages. Use `example.com` placeholders.
- All configuration comes from env. Add every new variable to `.env.example` (placeholder value) and the README table.
- Server responses must never contain tokens, upstream URLs or raw upstream bodies. Upstream failures become a `ServiceError` with a fixed message, or a generic message unless `DASHBOARD_DEBUG_ERRORS=true`.
- Do not print secrets in logs or tool output.
- Screenshots for pull requests use mock data or blur personal data, and are not committed.

## CI

- GitHub Actions jobs run on `blacksmith-2vcpu-ubuntu-2404`. Never `ubuntu-latest` or macOS runners.
- There is no deploy workflow: Coolify builds with Nixpacks (`nixpacks.toml`) when `main` changes.

## Style

- TypeScript strict, ES modules, single quotes, semicolons, two-space indent (`.editorconfig`).
- Explicit return types on exported functions; no `any`.
- Imports: packages, then `@/` aliases, then relative paths.
- Tailwind utilities first; theme colours are CSS variables in `src/index.css` (`.dark` for dark mode).
