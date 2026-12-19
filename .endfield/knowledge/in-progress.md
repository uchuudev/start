# start: in progress (2026-12-19)

## THOMAS'S GO (19 Dec, via Endministrator m84224): "Happy for myrtle to merge and they can be deleted."
1. MERGE #34 -> #35 -> #42, each on green CI, retargeting to main as I go. Have Perlica confirm the Coolify deploy, check the live page, note the one manual reload needed after #34. Report to Endministrator when #42 is live.
2. DELETE the three unfinished design worktrees (Fable Tokyo, Fable widgets, Astra retro), unpushed work included.
3. THEN the mobile pass (#4) on the winning design: ONE thread (overnight hold: one thread per Bot).
4. Leave the git-history hostname as is.

## PROGRESS
- #34 MERGED (76782b9). #35 retargeted to main and MERGED (14d503a). #32 and #33 should have closed automatically (check).
- RUNNING: chore thread mcp:dfb96fd5 (Sonnet): Part A retarget #42 to main + `gh pr ready 42`, report checks; Part B delete the three unfinished design worktrees + local branches (design/fable-4-tokyo, design/fable-6-widgets, design/astra-5-retro) and the clean/pushed finished ones; switch root checkout to main and pull.
- NEXT: when it reports #42 CLEAN + CI green (head 46ab272, or a re-run): pr_merge #42 (default method). Then: ask Perlica to confirm the Coolify deploy of the new main (live page, /api/dashboard and /api/settings writable:true, buildId), and report to Endministrator "#42 is live" incl. the one manual reload for stale tabs. Then update issues (#29, #30 comments as the bot; #11 stays open for Thomas; don't close #27 without asking), then the mobile pass (#4) as ONE Opus thread from main (brief: phone/tablet layouts of the Tokyo design, fix issues at 390px/768px/1024px, screenshots artifact, no backend change, PR waits for Thomas's review).

## Other facts
- PR #42 (WINNING design: Astra Tokyo flavour; no title/updated-at, icon buttons, cool white light mode, lights only in dark) was DRAFT, base feat/settings, head 46ab272, CI green, verified.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body updated.
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- A git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (winner #42), #11 (covered by #35), #4 mobile (in #30), #2 cache (in #34).
