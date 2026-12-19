# start: overview

- Repo uchuudev/start (PUBLIC: keep these notes free of hostnames, IPs, local paths, emails and personal data). Checkout on the dev machine under ~/Projects/start (local `main`). T3 project "start", unpaused 19 Dec 2026 for the revival (#27). The live page is tailnet-only (address known to Ops), deployed by Coolify from `main`.
- What it is: Thomas's personal browser start/new-tab page ("v11, The Selfhosting Version"). README explains pointing a browser's custom new-tab flag at it.
- Cards (live since 19 Dec): host server state (CPU, memory, temperature; n/a on a VM), Coolify apps and services statuses, next Fastmail CalDAV events, UK/Japan time, currency rates, WaniKani reviews (token currently rejected). Each card is a registry entry (server/cards/*, src/cards/registry.tsx); unconfigured cards are hidden. Settings are saved on the server (shared across devices), with drag-and-drop order, per-card options and versioned import/export; theme is per device.
- Design: Tokyo flavour (Astra 6.3, PR #42) won a six-then-nine-way bake-off: no title, Refresh and Settings icon buttons, cool white light mode, skyline lights only in dark. Mobile and tablet pass done (#44).
- Stack: React 19 + Vite 7 + Tailwind 4, TS 5.9, Bun runtime, plain node:http server (server/index.ts, api.ts, middleware.ts, cards/*, settings/*, services/*). src/: App.tsx, cards/, settings/, hooks/, components/{dashboard,settings,ui}. History: Next, Astro, SvelteKit, React.
- Git: main contains #26's rewrite and #31, #34, #35, #42, #44. Remote branch `dashboard` and the closed design branches are kept. No open PRs. Open issues all for Thomas: #27 umbrella, #29, #30, #2, #11 (done, to close), #28 (ai-dashboard card, planning).
- AGENTS.md on main describes commands, layout, how to add a card, public-repo/secrets rules, Blacksmith rule.
- Plan and order of work: see `decisions`; current state in `in-progress`.
