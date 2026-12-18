# start: in progress (2026-12-19)

- Project is UNPAUSED (see `decisions` for the order: M1 -> #29 backend -> #30 design bake-off).
- PR #31 "Revive the start page: milestone 1 (builds on #26)" is OPEN, bot-authored, branch revive/milestone-1, head 556b46b (includes .github/workflows/ci.yml, Blacksmith; CI GREEN first run), `evidence` artifact re-published for that head. WAITS FOR THOMAS'S REVIEW; do not merge. Thread: mcp:a33db563-04c6-447d-adbc-e9b385ad61d6 (worktree /home/thomas/.t3/worktrees/start/revive-milestone-1-8f8b5f5e17f71e32).
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- AFTER THOMAS MERGES #31 (check state on GitHub first, he often merges himself):
  1. Verify the Coolify card on the real deploy: the start app in Coolify already has a read-only COOLIFY_API_TOKEN and COOLIFY_API_URL (Coolify's internal address; /api/v1/version and /applications return 200 from inside the container, per Perlica). Check the card shows real site statuses; ask Perlica if the deploy lacks something. Report in #31 / to Endministrator.
  2. Close #26 as superseded (bot token). 3. Clean up worktrees (revive-milestone-1 and tm/* scratch ones, local branch ci/workflow), pull main on miina. 4. Root checkout /home/thomas/Projects/start is on `dashboard` with UNCOMMITTED temperature edits (system.ts, .env.example, README; now in the PR in cleaned form): switch to main only after confirming they are in main, never reset blindly.
- Still open: CPU temperature n/a (miina is a VM; leave it, no drivers). #26 history keeps add+revert of a Docker workflow (ec6df9b/b88ac65); left alone.
- Filed: #28 ai-dashboard usage card; #29 milestone 2 card model/settings backend; #30 milestone 3 design bake-off (depends on #29). All planning/large. TODO: ask Ptilopsis for the ai-dashboard API when #28 is wanted.
- Open issues: #27, #28, #29, #30, #11, #4, #2. Open PRs: #31, #26 (to be superseded).
