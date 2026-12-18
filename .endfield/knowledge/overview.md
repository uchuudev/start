# start: overview

- Repo uchuudev/start (PUBLIC: keep these notes free of hostnames, IPs, local paths, emails and personal data). Checkout on the dev machine under ~/Projects/start (local `main`). T3 project "start", unpaused 19 Dec 2026 for the revival (#27). The live page is tailnet-only (address known to Ops), deployed by Coolify from `main`.
- What it is: Thomas's personal browser start/new-tab page ("v11, The Selfhosting Version"). README explains pointing a browser's custom new-tab flag at it.
- Cards: host server state (CPU, memory, temperature; n/a on a VM), Coolify apps and services statuses, next Fastmail CalDAV events, UK/Japan time, currency rates, WaniKani reviews. Sections load in parallel with timeouts and per-section fallbacks; unconfigured cards are hidden. On main the settings are minimal/provisional (theme, show/hide, JSON export/import); PR #34 (card model) and #35 (settings) replace them.
- Stack: React 19 + Vite 7 + Tailwind 4 + shadcn-style UI, TS 5.9, Bun runtime, plain node:http server (server/index.ts, api.ts, middleware.ts, services/*; #34 moves cards to server/cards/*). src/: App.tsx, hooks/use-dashboard.ts, components/dashboard/*, components/ui/*. History: Next, Astro, SvelteKit, React.
- Git: main = old v10 + #26's rewrite + milestone 1 (#31, c9e1a59). #26 and #31 merged. Remote branch `dashboard` still exists (kept, retired; Coolify no longer uses it). Open: #34, #35 and design draft PRs #36-#41 (round 1) plus round 2.
- AGENTS.md on main describes commands, layout, public-repo/secrets rules, Blacksmith rule.
- Plan and order of work: see `decisions`; current state in `in-progress`.
