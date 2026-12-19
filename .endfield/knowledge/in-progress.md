# start: in progress (2026-12-19)

## THOMAS'S GO (19 Dec, via Endministrator m84224): "Happy for myrtle to merge and they can be deleted."
1. MERGE #34 -> #35 -> #42: DONE (#34 76782b9, #35 14d503a, #42 8a73709; each on green CI, retargeted to main by hand). #32 and #33 should have auto-closed (check with a read-only look).
2. DELETE the three unfinished design worktrees: DONE (chore thread mcp:dfb96fd5; also the clean+pushed finished worktrees; remote branches kept; check its report for anything skipped, e.g. its own worktree).
3. Leave the git-history hostname as is.
4. WAITING: Perlica (message sent) to confirm the Coolify deploy of the new main, the live /api/cards, /api/dashboard (buildId, coolify ready), /api/settings (writable true), volume ownership. Then report to Endministrator: "#42 is live" incl. the one manual reload for stale tabs.
5. THEN the mobile pass (#4) on the winning design: ONE Opus thread from main (brief: phone/tablet layouts of the Tokyo design, check 390/768/1024 px, fix issues, screenshots as a PR artifact, no backend changes, PR waits for Thomas's review; defaultBrief true, Opus medium, worktree from origin/main). Also update #29/#30 with a bot comment (done) and don't close #27 without asking.

## State
- main now = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design: no title/updated-at, icon buttons, cool white light mode, skyline lights only in dark). 185 tests. CI on Blacksmith.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body updated: winner #42.
- WaniKani token rejected (403), Fastmail env not set (Thomas's). CPU temperature n/a (VM; leave it).
- A git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Disk 87% (16G free): flag to Perlica/Thomas (worktree cleanup done now, re-check).
- Issues: #27 (umbrella; don't close without asking), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan (milestone 2 done: close with a bot comment after the deploy check), #32/#33 (closed by merges), #30 design bake-off (winner #42 merged), #11 (covered by #35; left open for Thomas), #4 mobile (next), #2 cache (done in #34: close with a comment, or leave for Thomas).
