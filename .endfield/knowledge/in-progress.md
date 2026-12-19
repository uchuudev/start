# start: in progress (2026-12-19)

## DONE (19 Dec, Thomas's go): #34 (76782b9), #35 (14d503a), #42 (8a73709) merged into main on green CI; Coolify deployed (live = 8a73709, healthy; calendar/coolify/server/currency ready, wanikani 403). Settings storage writable, volume at /app/data. #32 and #33 are CLOSED (auto). The three unfinished design worktrees were deleted. Git-history hostname left as is.

## WAITING FOR THOMAS: PR #44 "Mobile and tablet pass for the Tokyo design (#4)" https://github.com/uchuudev/start/pull/44 (feat/mobile-pass, head bd2da57, CI green, 185 tests, 11 files in src/components + index.html + index.css, no server/workflow files, artifact matches head, no personal data; verified on GitHub 19 Dec). Visual improvement: Thomas reviews, then I merge (his go-ahead). Things for his eye: Coolify taller on phones (badge under name), calendar titles wrap to 2 lines on desktop too, NOT tested on a real phone (notch padding + settings sheet). After merge: ask Perlica to confirm the deploy; close #4 (auto via "Closes #4").

## TODO (small)
- Remove the leftover worktree `design-fable-5-retro-*` (branch design/fable-5-retro, pushed, PR #43 closed) and the worktree of feat/mobile-pass after #44 merges (check clean + pushed first). Branches on the remote stay.
- Comment as the bot on #29 and #30: milestones 2 and 3 done (merged #34/#35/#42); close #29 and #30 only if Thomas agrees (or just close them: they are my planning issues, done; low risk, but ask Endministrator). #2 (cache) done by #34; #11 covered by #35 (left open for Thomas): comment as the bot offering to close. Don't close #27 without asking.
- Disk 87% (16G free): flag to Perlica/Thomas.

## Other facts
- main = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design: no title/updated-at, icon buttons, cool white light mode, skyline lights only in dark). 185 tests. CI on Blacksmith.
- Other design PRs #36-#41, #43 CLOSED (branches kept). Issue #30 body: winner #42 merged.
- For Thomas (not code): WaniKani token rejected (403). CPU temperature n/a (VM; leave it).
- A git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Issues: #27 (umbrella; don't close without asking), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #30 design bake-off, #11, #4 mobile (PR #44), #2 cache.
- HOLD (one thread per Bot overnight) may still be on: no threads running now.
