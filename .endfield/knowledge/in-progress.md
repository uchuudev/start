# start: in progress (2026-12-19)

## #42 UPDATED and verified (19 Dec): head 46ab272, draft, CLEAN, CI green (185 tests), no workflow files, `evidence` artifact commit_oid = head, no local paths in the body. Lit windows are dark-mode only (hidden dark:block rect), light mode = plain silhouettes; no twinkle animation (so nothing to turn off under reduced motion; a blanket reduced-motion rule exists). Not 100% confirmed: nothing else renders the window pattern in light mode (the visual check is in the screenshots). Tell Endministrator/Thomas.

## Stack ready for Thomas's review (verified on GitHub 19 Dec): all CLEAN, CI green, no workflow files, `evidence` artifact commit_oid = head on each.
- PR #34 (#32 card model) base main, head ea0fda2, 50 files. PR #35 (#33 settings) base feat/card-model, head f4e52a9, 61 files, 185 tests; covers #11 (left open for Thomas). PR #42 (WINNING design: Astra Tokyo flavour; Thomas's changes: no title/updated-at, icon buttons, cool white light mode, lights only in dark) DRAFT, base feat/settings, head 46ab272. Merge order #34 -> #35 -> #42 (retarget each base to main by hand with `gh pr edit --base main` as the previous merges; auto-delete is OFF). #42 is a draft: mark ready when Thomas approves.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body updated.
- Merging is Thomas's call (he hasn't said I may merge #34/#35/#42). Asked via Endministrator; answer pending.
- After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true (DATA_DIR=/app/data volume in place). Tabs open on the current production build need one manual reload after #34 goes live.
- After #42 merges: mobile pass (#4) on the winning design; then #28 ai-dashboard card when wanted.
- PAUSED design threads (Fable Tokyo mcp:17f7156e local 6da9ba2; Fable widgets mcp:c99d24fd local 016e592; Astra retro mcp:c981dd43 local 0a3986a): NOT to be resumed. Their worktrees have UNPUSHED local commits: don't delete them without asking Thomas (question pending).
- HOLD v2 (miina overloaded) may still be in force: at most ONE active thread at a time.

## Pending questions for Thomas (sent): may I merge #34, #35, #42 in that order? What to do with the three unfinished designs' worktrees? WaniKani token (403) and Fastmail env in Coolify; whether to rewrite git history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are clean now; history keeps it; page is tailnet-only).

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- TODO: remove the worktree of the fix thread (branch fix-settings / fix/review-34-35) and other finished worktrees (only after checking clean + pushed).
- Still open: CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (winner #42), #11 (covered by #35), #4 mobile (in #30), #2 cache (in #34).
