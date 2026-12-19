# start: in progress (2026-12-19)

## THOMAS'S GO (19 Dec, via Endministrator m84224): "Happy for myrtle to merge and they can be deleted."
1. MERGE #34 -> #35 -> #42, each on green CI, retargeting to main as I go. Have Perlica confirm the Coolify deploy, check the live page, note the one manual reload needed after #34. Report to Endministrator when #42 is live.
2. DELETE the three unfinished design worktrees (Fable Tokyo mcp:17f7156e branch design/fable-4-tokyo, Fable widgets mcp:c99d24fd design/fable-6-widgets, Astra retro mcp:c981dd43 design/astra-5-retro), unpushed work included; branches need not be kept (delete local branches; remote branches of the closed PRs #36-#41, #43 stay; the three above were never pushed except fable-5-retro PR #43 which is closed, branch kept).
3. THEN the mobile pass (#4) on the winning design: ONE thread (the overnight hold of one thread per Bot is still on).
4. Leave the git-history hostname as is (he didn't ask for a rewrite).

## PROGRESS
- #34 MERGED (76782b9, CI green, default merge method). Next: retarget #35 to main (chore thread mcp:ea2c6b13 running: `gh pr edit 35 --base main`, then reports mergeable + checks), then pr_merge #35, then retarget #42 (base feat/settings -> main), mark ready (`gh pr ready 42`), check CI, pr_merge #42. After each merge, ask Perlica to confirm the deploy at the end (after #42): live page, /api/settings writable:true, one manual reload for stale tabs.
- Then: close issues done by merges? #32 (PR #34 says Closes #32) and #33 (#35 Closes #33) close automatically on merge into main; #11 stays open for Thomas (covered by #35); #29 umbrella and #30: update/close after #42 (comment as the bot; ask before closing #27).

## Other facts
- PR #42 (WINNING design: Astra Tokyo flavour; no title/updated-at, icon buttons, cool white light mode, lights only in dark) DRAFT, base feat/settings, head 46ab272, CI green, verified.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body updated.
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout clean on local `main` (pull after the merges); a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- TODO: remove the worktree of the fix thread (branch fix-settings / fix/review-34-35) and other finished worktrees (only after checking clean + pushed).
- Still open: CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (winner #42), #11 (covered by #35), #4 mobile (in #30), #2 cache (in #34).
