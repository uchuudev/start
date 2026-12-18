# start: in progress (2026-12-19, night)

## Round 1 DONE, waiting for THOMAS: #34, #35 + six design draft PRs #36-#41 (all green). Questions pending for him: which design/mix; may I merge #34 then #35; WaniKani token (403) and Fastmail env in Coolify; whether to rewrite history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are now clean; git history keeps it; the page is tailnet-only).
- PR #34 (#32 card model) base main, head fb7194a (before fixes). PR #35 (#33 settings) base feat/card-model, head 03e9ae6 (before fixes); covers #11. DATA_DIR=/app/data persistent volume in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true.
- Round 1 designs (draft, base feat/settings): Astra #36 calm, #37 dense, #38 soft; Fable #40 calm, #41 dense, #39 soft.

## FIX THREAD RUNNING (Opus, mcp:ac45dcd0, branch fix/review-34-35): pushes review fixes to the EXISTING branches feat/card-model (#34: X-Time-Zone validation, resolveOptions in try, pass ctx.signal, stale-tab buildId) then merges it into feat/settings and fixes #35 (settings writes only when ready, stale-GET generation counter, nesting-depth cap, timestamped .bak, ALLOWED_HOSTS, ETag/If-Match 409, currency base/symbols). No force pushes; re-publishes both `evidence` artifacts; updates the PR descriptions. When it reports: verify both PRs (CI green, artifact commit_oid = head), then NOTE FOR DESIGN BRANCHES: design PRs #36-#42+ are based on the OLD feat/settings head; a merge of the new feat/settings into the design branches is needed later (the winner will be rebased/merged anyway). Tell Thomas in the summary. Don't touch design branches while design threads are still running.

## Round 2 (overnight, "do more designs for start"): 4 Tokyo flavour, 5 terminal/retro, 6 glanceable widgets on both models; same setup (defaultBrief false, no subagents, draft PRs from feat/settings, one artifact each, no merge). Branches design/{fable,astra}-{4-tokyo,5-retro,6-widgets}.
- Fable (parallel, RUNNING): mcp:17f7156e (4 Tokyo), mcp:f3899391 (5 retro), mcp:c99d24fd (6 widgets).
- Astra ONE AT A TIME (Plus 5h cap shared with Kroos and Skadi; never a paid API): astra-4 Tokyo DONE = draft PR #42 https://github.com/uchuudev/start/pull/42 (head 08aeafe, CI green, 156 tests; SVG panorama of Mt Fuji + Tokyo Tower + skyline between the clocks, warm paper + vermilion light, indigo + soft neon dark, bilingual headings). astra-5 retro = mcp:c981dd43 RUNNING. TODO: when it finishes launch astra-6 widgets (design/astra-6-widgets): same brief as Fable 6 (mcp:c99d24fd), Astra model (codex/gpt-6.3-astra), "Design (Astra 6.3): glanceable widgets (#30)" title. Add a tablet 1024x768 screenshot.
- Disk 87% (16G free), unchanged after the worktree cleanup: flag to Perlica/Thomas in the morning summary.

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout is clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it).
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (round 1 + round 2; update the body when round 2 lands), #11, #4 mobile (in #30), #2 cache (in #34).
