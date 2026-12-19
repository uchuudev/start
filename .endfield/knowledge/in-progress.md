# start: in progress (2026-12-19)

## DONE (19 Dec): #34 (76782b9), #35 (14d503a), #42 (8a73709), #44 mobile pass (253e8b9, "Closes #4"; merged on Thomas's "can merge") are all in main, CI green each. #32, #33 closed (auto). #31 earlier. Three unfinished design worktrees deleted. Git-history hostname left as is.

## RUNNING / WAITING
- Perlica (message m84490): confirm Coolify deployed 253e8b9, healthy, `/` and /api/dashboard 200, buildId (previous was 11.0.0-mxufgx4d). Then report "#44 is live" to Endministrator (briefly) incl. note: open tabs reload themselves once when the build id changes.
- Chore thread mcp:af66072e (Sonnet): bot comments on #29, #30, #2, #11 (all left OPEN for Thomas to close), reports #4 state (should be auto-closed), removes the leftover worktrees (design/fable-5-retro, feat/mobile-pass) if clean+pushed, deletes their local branches, root checkout main pull. When it reports: verify, update notes.

## Open for Thomas (not code)
- WaniKani token rejected (403): needs a new key in Coolify (`WANIKANI_API_TOKEN`), then Perlica redeploys.
- Issues left open for him to close: #27 (umbrella), #29, #30, #2, #11 (all done), #28 (ai-dashboard usage card, planning/large: ask Ptilopsis for the API when he wants it).
- A git stash and a backup patch in the home dir (old temperature work, already in main): ask Thomas before deleting.
- CPU temperature n/a (VM; leave it). Disk 87% (16G free): flag to Perlica/Thomas.

## State
- main = #31 + #34 (card model) + #35 (settings) + #42 (Tokyo design) + #44 (mobile pass). 185 tests. CI on Blacksmith (.github/workflows/ci.yml). Design PRs #36-#41, #43 closed (branches kept).
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- HOLD (one thread per Bot overnight) may still be on.
