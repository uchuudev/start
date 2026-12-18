# start: build, run, deploy (as of 2026-12-18, branch `dashboard`)

- Package manager Bun (bun.lock), bun 1.4.5 / node 24 on miina. `.npmrc` engine-strict=true but no `engines` field.
- Scripts: `bun run dev` (vite dev --host 0.0.0.0, API middleware mounted in vite.config.ts), `build` (tsc + vite build), `check` (tsc only), `start` (bun server/index.ts serves dist/ on PORT, default 3000), `preview`.
- No tests, no lint (no vitest/eslint/prettier). Only tsc + build. .editorconfig exists.
- Deploy: Nixpacks (nixpacks.toml: bun, `bun install --frozen-lockfile`, `bun run build`, start `bun run start`; nixpkgs pinned by hash), presumably Coolify on miina. No Dockerfile. A Docker build/deploy workflow was added (ec6df9b) then reverted (b88ac65).
- CI: no .github dir at all; deliberate ("No need for deploy workflow as no tests"). If CI is added: runs-on blacksmith-2vcpu-ubuntu-2404, push only on main, pull_request otherwise.
- Env var NAMES: COOLIFY_API_URL, COOLIFY_API_TOKEN; FASTMAIL_CALDAV_USERNAME/PASSWORD/URL, FASTMAIL_CALENDAR_LIMIT, FASTMAIL_CALENDAR_LOOKAHEAD_DAYS; WANIKANI_API_TOKEN; optional SYSTEM_TEMPERATURE_ROOT, SYSTEM_TEMPERATURE_PATH, DASHBOARD_DEBUG_ERRORS, PORT (last two missing from .env.example/README). Never print values.
