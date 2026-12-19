# start: in progress (2026-12-19)

## WINNER PICKED (Thomas, 19 Dec): PR #42 (Astra, Tokyo flavour, branch design/astra-4-tokyo, thread mcp:9736da30) WITH CHANGES: (1) no "start" title and no "updated at": a quiet header like #36/#40; (2) Refresh and Settings as plain icon buttons; (3) remove the lit windows in the skyline buildings; (4) light-mode background/surfaces from cream to a shade of WHITE. Sent to the #42 thread (run 2), plus: merge the new origin/feat/settings first, re-take screenshots, re-publish the `evidence` artifact for the new head, update the PR description, CI green. When it reports: verify #42 on GitHub (read-only check: CI, artifact commit_oid = head, no workflow files), then tell Endministrator/Thomas with the link; Thomas reviews. #42 is stacked on #35 (on #34): merge order #34 -> #35 -> #42, retargeting bases as each merges.
- DONE: the other design PRs #36-#41 and #43 are CLOSED (bot comment on each, branches kept). Issue #30 body updated (winner #42, others closed, mobile pass #4 still to do).
- PAUSED design threads (Fable Tokyo mcp:17f7156e local 6da9ba2; Fable widgets mcp:c99d24fd local 016e592; Astra retro mcp:c981dd43 local 0a3986a): NOT to be resumed (losing designs). Their worktrees have UNPUSHED local commits: don't delete them without asking Thomas (or push the branches first if he wants them kept). Astra widgets was never launched: cancelled. Fable retro (PR #43) closed.
- HOLD v2 (miina overloaded) may still be in force: at most ONE active thread at a time; Thomas asked for the #42 work, so only that thread runs.

## Pending questions for Thomas: may I merge #34 then #35 (then #42 retargeted to main)? What to do with the three unfinished designs' worktrees (delete or keep)? WaniKani token (403) and Fastmail env in Coolify; whether to rewrite git history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are clean now; history keeps it; page is tailnet-only).

## State of the stack
- PR #34 (#32 card model) base main, head ea0fda2, CI green, review fixes applied. PR #35 (#33 settings) base feat/card-model, head f4e52a9, CI green, 185 tests; covers #11 (left open for Thomas). DATA_DIR=/app/data persistent volume in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true. Tabs open on the current production build need one manual reload after #34 goes live.
- TODO (read-only check when threads are calm): verify #34/#35 on GitHub (CI, artifact commit_oid = head) and remove the worktree of the fix thread (branch fix-settings / fix/review-34-35).

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (winner #42), #11 (covered by #35), #4 mobile (in #30), #2 cache (in #34).
