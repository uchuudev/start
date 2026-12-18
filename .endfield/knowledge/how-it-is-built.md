# start: build, run, deploy (main at c9e1a59, 2026-12-19)

- Bun (bun.lock), bun 1.4.5 / node 24 on miina; `engines` set; engine-strict.
- Scripts: `bun run dev` (vite dev, API middleware mounted in vite.config.ts), `check` (tsc), `test` (Vitest, 63 tests on server services on main; 156 on #35), `build` (tsc + vite build), `start` (bun server/index.ts serves dist/ on PORT, default 3000). No lint tool.
- CI: .github/workflows/ci.yml on `blacksmith-2vcpu-ubuntu-2404`: bun install --frozen-lockfile, check, test, build; push on main + pull_request; no deploy job. Changing any workflow file needs `endfield-gh-token --workflows start`.
- Deploy: Coolify (Nixpacks, nixpacks.toml: bun) at https://start.aminyan.dev, deploying from `main`. Persistent volume `...-start-data` mounted at /app/data (Perlica, 19 Dec) for #35's settings file (DATA_DIR default ./data = /app/data). No Dockerfile.
- API (main): unauthenticated, LAN/tailnet only (README Security note). GET /api/dashboard and /api/dashboard/<section>, no-store JSON, x-time-zone header. (#34 changes it to /api/cards, /api/dashboard => {generatedAt, cards}, /api/dashboard/<id>; #35 adds GET/PUT /api/settings.)
- Env var NAMES (documented in .env.example): COOLIFY_API_URL, COOLIFY_API_TOKEN (read-only; in the Coolify app the URL is Coolify's internal address); FASTMAIL_CALDAV_*, FASTMAIL_CALENDAR_*; WANIKANI_API_TOKEN; SYSTEM_TEMPERATURE_ROOT/PATH; DASHBOARD_DEBUG_ERRORS; PORT; currency base/symbols; DATA_DIR (#35). Never print values; never commit hostnames/IPs/emails (public repo).
- Coolify card: accepts URL with or without /api/v1, no redirects followed, clear per-card errors, lists services as well as applications, URL not sent to the browser.
- After #34/#35 merge: ask Perlica to confirm the deploy and that /api/settings reports writable: true.
