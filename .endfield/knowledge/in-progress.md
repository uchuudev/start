# start: in progress / known issues (2026-12-18)

- Thomas's ask (via Endministrator): "see how #26 currently works and use it as a new base for #27 which we'll plan together". Read-only Sonnet thread mcp:3f10f5f3-c2b6-49a5-a332-9fab2719000f is investigating #26 (diff, build, tests, behind-main, deps, CI, relation to #27). When it reports: write summary + rebase/merge/fresh-branch recommendation, send to Endministrator for Thomas, add as comment on #27 with open questions. DO NOT start building: Thomas wants to plan #27 with me first.
- #27 "Revive the start page" (size:large, planning): is it still wanted; move stack to what newer projects use (TS 7, CI with typecheck+tests, Coolify or Workers); merge/rework/close #26 first; which of #2 (cache API responses), #4 (more responsive), #11 (export/import settings) still apply; unpause project when revived.
- WARNING: the root checkout (/home/thomas/Projects/start, branch `dashboard`) has UNCOMMITTED work: system.ts (~130 lines: scans Linux thermal zones/hwmon, SYSTEM_TEMPERATURE_ROOT/PATH overrides), .env.example +5, README. Do not reset/clean that checkout. Ask Thomas whether to commit it onto the base.
- Known gaps: no CI, tests, lint, engines; undocumented env vars; leftover src/lib/assets/favicon.svg from SvelteKit; deps not audited yet.
- Open issues: #27, #11, #4, #2. Open PR: #26.
