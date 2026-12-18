# Agent guidelines

Start is a self-hosted start page: React 19 + Vite 7 + Tailwind 4 in `src/`, a small Bun `node:http` server in `server/`. Bun manages dependencies (`bun.lock`); do not use npm or pnpm.

## Commands

- `bun install --frozen-lockfile` to install.
- `bun run dev` runs Vite with the API mounted (`vite.config.ts` plugs `server/middleware.ts` into the dev server).
- `bun run check` type-checks (`tsc`), `bun run test` runs Vitest, `bun run build` type-checks and builds `dist/`.
- `bun run start` serves `dist/` and `/api` (`server/index.ts`).
- Run `check`, `test` and `build` before pushing; CI runs the same.

## Layout

- `server/api.ts`: the list of dashboard sections, each wrapped in a timeout with a fallback.
- `server/services/*.ts`: one file per upstream (Coolify, CalDAV, currency, WaniKani, system). Keep parsing in exported pure functions and test them in `server/services/__tests__/` with fixtures and a mocked `fetch`; tests never call real APIs.
- `server/services/shared.ts`: env helpers, caching, timeouts, and `ServiceError` for messages that are safe to show in the browser.
- `src/types/dashboard.ts`: the API payload types shared by server and client.
- `src/components/dashboard/*-panel.tsx`: one card per section. `src/lib/settings.ts`: client settings (localStorage), validated on load and import.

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
