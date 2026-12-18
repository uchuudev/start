# start: in progress (2026-12-19)

- Project is UNPAUSED; Thomas approved milestone 1 (see `decisions`).
- RUNNING: Opus thread mcp:a33db563-04c6-447d-adbc-e9b385ad61d6 on branch revive/milestone-1 (from origin/dashboard): temperature commit, bun audit fixes, Coolify card fix, settings, Vitest, Blacksmith CI, README/AGENTS.md, public-repo scan, PR with screenshots as artifact (not merged). When it finishes: read its report, check the PR on GitHub (state, checks), tell Endministrator the PR URL. PR waits for Thomas's review; do not merge. After he merges: close #26 as superseded, clean up the worktree, pull main on miina.
- Filed #28 "Add an ai-dashboard usage card" (planning/large). TODO: ask Ptilopsis which ai-dashboard API/endpoint it should read when Thomas wants it.
- TODO: propose the Fable 5.2 vs Astra 6.3 design bake-off to Endministrator once the card backend is settled (do not launch yet).
- Root checkout /home/thomas/Projects/start is on `dashboard` with UNCOMMITTED temperature work (system.ts, .env.example, README): never reset/clean; after the PR merges, it can be discarded or the checkout switched to main only after confirming the work is in the PR.
- Open issues: #27, #28, #11, #4, #2. Open PR: #26 (to be superseded).
- #26 facts (for reference): main = merge-base 9f5d48b; builds and tsc pass; 26 audit vulns at the time; no tests/CI; /api unauthenticated (LAN/tailnet only); Coolify/Fastmail/WaniKani untested with real creds then.
