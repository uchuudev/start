# start: in progress (2026-12-19)

- Project is UNPAUSED (see `decisions` for the order: M1 -> #29 backend -> #30 design bake-off).
- PR #31 (milestone 1) MERGED by me on Thomas's go-ahead ("Looks good to me, please merge and continue") as c9e1a59 (CI green). main now has the React/Bun rewrite, Vitest, Blacksmith CI (.github/workflows/ci.yml), AGENTS.md, minimal provisional settings.
- RUNNING: cleanup thread mcp:45e342e2-ddc3-45f1-80cb-334c5b28e05d (Sonnet): closes #26 as superseded + comments on #27 (as the bot), stashes root checkout's uncommitted temperature work (+ backup patch in /home/thomas/start-uncommitted-backup-*.patch, stash kept) and moves it to main, removes worktrees/local branches (revive/milestone-1, ci/workflow, tm/*). When done: read its report, verify, update notes.
- WAITING: Perlica (message m79424) for: has the Coolify deploy of c9e1a59 finished, and the live URL/response of `/api/dashboard/coolify` (real statuses or error?). Report the result to Endministrator; fix the Coolify card if it errors (new thread, PR, Thomas reviews).
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (miina is a VM; leave it, no drivers). 
- Filed: #28 ai-dashboard usage card; #29 milestone 2 card model/settings backend; #30 milestone 3 design bake-off (depends on #29). All planning/large. TODO: ask Ptilopsis for the ai-dashboard API when #28 is wanted. Next for Thomas: plan #29 with him.
- Open issues: #27, #28, #29, #30, #11, #4, #2. Open PR: #26 (being closed).
