# start: in progress (2026-12-19)

## DONE (19 Dec): #34 (76782b9), #35 (14d503a), #42 (8a73709), #44 mobile pass (253e8b9; #4 closed automatically) merged into main, CI green each. #32, #33, #4 closed. Tidy-up done: bot comments posted on #29, #30, #2, #11 (all left OPEN for Thomas to close); leftover worktrees/local branches removed (only `main` remains; remote branches kept); root checkout clean on main. Git-history hostname left as is.

## WAITING
- Perlica (message m84490): confirm Coolify deployed 253e8b9, healthy, `/` and /api/dashboard 200, new buildId (previous 11.0.0-mxufgx4d). Then report briefly "#44 is live" to Endministrator (open tabs reload by themselves once when the build id changes).
- Thomas: WaniKani token rejected (403): new key in Coolify (`WANIKANI_API_TOKEN`), then Perlica redeploys.

## Open issues, all left for Thomas to close or decide: #27 (umbrella), #29, #30, #2, #11 (all done), #28 (ai-dashboard usage card, planning/large: ask Ptilopsis which API to read when he wants it).

## Housekeeping flags
- DISK is now 92% used (105G of 116G, 11G free) on the machine that runs the threads: flag to Perlica/Thomas (it was 87% earlier). Not mine to clean beyond worktrees.
- A git stash `stash@{0}` ("pre-main uncommitted temperature work (now in #31)") and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- CPU temperature n/a (VM; leave it).

## State
- main = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design) + #44 (mobile pass). 185 tests. CI on Blacksmith (.github/workflows/ci.yml). Design PRs #36-#41, #43 closed (branches kept).
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- No threads running. HOLD (one thread per Bot overnight) may still be on.
