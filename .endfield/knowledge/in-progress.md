# start: in progress / known issues (2026-12-18)

## #26 findings (Sonnet thread mcp:3f10f5f3, done)
- #26 = PR `dashboard` -> `main`, 9 commits, 85 files, +2347/-2195. Replaces SvelteKit 2/Svelte 5 with React 19 + Vite 7 SPA + Bun node:http backend. Removed: Svelte code, top-sites, countdown widget, AGENTS.md, .cursor/mcp.json, opencode.json. Added nixpacks.toml, .env.example. (Theme toggle: report said removed, survey saw a toggle in the current code; verify.)
- main has NOT moved since branch cut: merge-base 9f5d48b (2025-12-03) = main tip. 0 behind, 9 ahead, no conflicts, MERGEABLE/CLEAN. Last branch commit 2026-06-19. No reviews/comments.
- `bun install --frozen-lockfile` OK (~138s), `bun run check` (tsc) passes, `bun run build` passes (1690 modules, JS 243kB). No tests, no lint, no CI, no Dockerfile.
- `bun audit`: 26 vulns (1 critical: vite 7.3.2 dev-server RCE, fixed in 7.3.8; 10 high, 11 moderate, 4 low). `bun audit fix` fixes most within current ranges. Majors available: vite 8, rollup 5, typescript 7.1.2.
- No auth on /api; API may expose Coolify/system data. Not reviewed: only OK on private network. Services (Coolify, Fastmail, WaniKani) untested with real creds.
- Relation to #27: #26 covers Coolify/Nixpacks self-hosting and part of #2 (server-side fetch + timeouts); not #11 (old localStorage settings); #4 unverified on mobile; lacks tests/CI that #27 wants.
- RECOMMENDATION: fresh branch off main containing #26's commits (no rebase/merge needed since main = merge-base); leaves #26 closable after. Steps: bun audit fix + bump within 7.x; Blacksmith CI (install, tsc, build, then Vitest for server/services, Fastmail tz first); decide TS7/vite 8; Dockerfile or keep Nixpacks; restore AGENTS.md for React; real-credential run; triage #2/#4/#11.

## Status
- Summary sent to Endministrator for Thomas. Posting it as a comment on #27: waiting on check of which GitHub login threads' `gh` uses (thread mcp:b0a574c6); if it is Thomas's own login, ask him before commenting.
- DO NOT start building: Thomas wants to plan #27 with me first.
- #27 "Revive the start page" (size:large, planning) asks: still wanted + first milestone; stack (TS 7, CI typecheck+tests, Coolify or Workers); merge/rework/close #26; which of #2, #4, #11 apply; unpause project. Done when #26 merged/closed, old issues triaged, plan + first issues filed.
- WARNING: root checkout (/home/thomas/Projects/start, branch `dashboard`) has UNCOMMITTED work: server/services/system.ts (~130 lines: scans Linux thermal zones/hwmon, SYSTEM_TEMPERATURE_ROOT/PATH overrides), .env.example +5, README. Do not reset/clean. Ask Thomas whether to commit it onto the new base.
- Gaps: undocumented env vars PORT, DASHBOARD_DEBUG_ERRORS; leftover src/lib/assets/favicon.svg (SvelteKit).
- Open issues: #27, #11, #4, #2. Open PR: #26.
