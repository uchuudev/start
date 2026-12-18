# start: overview

- Repo uchuudev/start (PUBLIC), checkout /home/thomas/Projects/start on miina (local `main`). T3 project "start" (id c0ac5f2b-0402-4af5-8c21-ab28087566a9), unpaused 19 Dec 2026 for the revival (#27). Live site: https://start.aminyan.dev (tailnet only; see `in-progress` for what it currently runs).
- What it is: Thomas's personal browser start/new-tab page ("v11, The Selfhosting Version"). README: point Helium's `helium://flags/#custom-ntp` at it.
- Cards: host server state (CPU, memory, temperature; n/a on miina, a VM), Coolify apps and services statuses, next Fastmail CalDAV events, UK/Japan time, currency rates, WaniKani reviews. Sections load in parallel with timeouts and per-section fallbacks; unconfigured cards are hidden ("not configured" in settings). Minimal settings (theme, show/hide cards, JSON export/import) are PROVISIONAL until #29.
- Stack: React 19 + Vite 7 + Tailwind 4 + shadcn-style UI, TS 5.9, Bun runtime, plain node:http server (server/index.ts, api.ts, middleware.ts, services/{coolify,currency,fastmail,system,wanikani,shared}.ts). src/: App.tsx, hooks/use-dashboard.ts, components/dashboard/*, components/ui/*. History: Next, Astro, SvelteKit, React.
- Git: main = old v10 + #26's rewrite + milestone 1 (#31, c9e1a59). Both #26 and #31 are merged. Remote branch `dashboard` still exists (kept, retired). Coolify still deploys from `dashboard` until Perlica switches it.
- AGENTS.md on main describes commands, layout, public-repo/secrets rules, Blacksmith rule.
- Plan and order of work: see `decisions` (M1 done -> #29 -> #30; #28 follow-up).
