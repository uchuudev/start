# start: in progress (2026-12-19)

## DONE (19 Dec, Thomas's go): #34 (76782b9), #35 (14d503a), #42 (8a73709) merged into main on green CI; Coolify deployed all three (live = 8a73709, healthy). Live check by Perlica: /api/cards, /api/dashboard (buildId present), coolify ready (11 apps), calendar ready (Fastmail IS configured), server/currency ready, wanikani error 403 (Thomas's token); /api/settings writable true, persisted false (nothing saved yet); volume mounted at /app/data, root-owned, writable. Reported to Endministrator ("#42 is live", one manual reload for stale tabs). The three unfinished design worktrees were deleted (and the clean finished ones); root checkout back on main. Git-history hostname left as is (Thomas didn't ask for a rewrite).

## RUNNING: mobile pass (#4): Opus thread mcp:e7a11831-f211-4076-94e2-77f20a7b2e0d on branch feat/mobile-pass from origin/main (layout only; phones/tablet/landscape; touch + keyboard drag-and-drop; safe areas; 44px targets; 16px inputs; before/after screenshots as one artifact; CI green; PR "Closes #4"; no merge). When it reports: verify the PR on GitHub (read-only check: CI, artifact commit_oid = head, no workflow files, no personal data), tell Endministrator, PR waits for Thomas's review (visual change).
- HOLD (one thread per Bot overnight) still on: don't launch anything else while it runs, except tiny chores if needed.

## TODO (small): read-only check that #32 and #33 auto-closed; comment as the bot on #29 and #30 that milestones 2 and 3 are done; close #29 and #30 if Thomas agrees (they are planning issues of mine to tidy; ask before closing #27); #2 (cache) is done by #34 (comment/close); #11 covered by #35 (left open for Thomas). Remove leftover worktrees if any (check `git worktree list`).

## State
- main = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design: no title/updated-at, icon buttons, cool white light mode, skyline lights only in dark). 185 tests. CI on Blacksmith.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body: winner #42 merged.
- For Thomas (not code): WaniKani token rejected (403). CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.
- A git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Issues: #27 (umbrella; don't close without asking), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #30 design bake-off, #11, #4 mobile (in progress), #2 cache.
