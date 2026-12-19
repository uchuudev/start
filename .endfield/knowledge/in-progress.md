# start: in progress (2026-12-19)

## ALL DONE and LIVE (19 Dec): #31, #34, #35, #42 (Tokyo design) and #44 (mobile pass; closes #4) are merged into main and live (build id changed from 11.0.0-mxufgx4d to 11.0.0-mxug1a4q; open tabs reload once; container healthy). #32, #33, #4 closed. Bot comments posted on #29, #30, #2, #11 (left OPEN for Thomas to close). All worktrees/local branches removed (remote branches kept); repo checkout clean on main. Git-history hostname left as is (Thomas didn't ask for a rewrite). Reported to Endministrator.

## For Thomas (not code)
- WaniKani token rejected (403): new key in Coolify (`WANIKANI_API_TOKEN`), then Perlica redeploys.
- Issues to close when he likes: #27 (umbrella), #29, #30, #2, #11 (all done). #28 ai-dashboard usage card: planning/large; when he wants it, ask Ptilopsis which API to read, then plan with him.
- One look on a real phone (settings sheet, notch spacing).
- DISK 92% (11G free) on the machine that runs the threads: Perlica/Thomas.
- A git stash `stash@{0}` and a backup patch in the home dir (old temperature work, already in main): ask Thomas before deleting.
- CPU temperature n/a (VM; leave it).

## State
- main = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design) + #44 (mobile pass). 185 tests. CI on Blacksmith (.github/workflows/ci.yml). Design PRs #36-#41, #43 closed (branches kept).
- No threads running. Nothing in flight. The overnight hold (one thread per Bot) may still be on: check before launching.
- Next possible work (only when Thomas asks): #28 ai-dashboard card (needs planning), more cards ("custom card" = title + endpoint was left as a possible future idea), terminal/retro or widgets designs were abandoned.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
