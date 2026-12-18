# start: overview

- Repo uchuudev/start, checkout /home/thomas/Projects/start on miina. T3 project "start" (id c0ac5f2b-0402-4af5-8c21-ab28087566a9, created 2026-12-18). Project is PAUSED for T3 launches per #27 (check with crash_t3_pause_project; Thomas unpauses when revived).
- What it is: Thomas's personal browser start/new-tab page ("v11, The Selfhosting Version", @uchuudev/start 11.0.0). README: point Helium's `helium://flags/#custom-ntp` at it.
- Cards: host server state (CPU, memory, temperature), other Coolify projects, next Fastmail CalDAV events (own panel), BST/JST time, GBP to USD/JPY/EUR rates, WaniKani reviews. Sections load in parallel with timeouts and per-section fallbacks; theme toggle. README says built with Codex, design by Claude.
- Stack history: Next, Astro, SvelteKit, now React 19 + Vite 7 + Tailwind 4 + shadcn-style UI, TS 5.9, Bun runtime, plain node:http server (server/index.ts, api.ts, middleware.ts, services/{coolify,currency,fastmail,system,wanikani,shared}.ts). src/ has App.tsx, hooks/use-dashboard.ts, components/dashboard/* (one per card), components/ui/*.
- Git: `origin/main` (9f5d48b "Update dependencies") is the OLD pre-React version. The v11 rewrite lives on branch `dashboard` (PR #26, open since 19 Apr 2026, +2347/-2195, mergeable, no checks). Local checkout is on `dashboard` and has NO local `main`.
- Agents file: none now (no CLAUDE.md/AGENTS.md); old commits suggest one existed.
- Merged PR history stops in 2021 (#25 bump next).
