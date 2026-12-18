# start: in progress (2026-12-19, night)

## Round 1 DONE, waiting for THOMAS: #34, #35 + six design draft PRs #36-#41 (all verified green on GitHub). He reviews in the morning; Endministrator re-sends the summary. Questions pending for him: which design/mix; may I merge #34 then #35; WaniKani token (403) and Fastmail env in Coolify.
- PR #34 (#32 card model) base main, head fb7194a, NOT merged. URL changes: /api/dashboard/system -> /server, /fastmail -> /calendar; /api/dashboard => { generatedAt, cards }; GET /api/cards.
- PR #35 (#33 settings) base feat/card-model, head 03e9ae6, NOT merged; covers #11 (left open for Thomas). DATA_DIR=/app/data persistent volume is in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true.
- Round 1 designs (draft, base feat/settings): Astra #36 calm, #37 dense, #38 soft; Fable #40 calm, #41 dense, #39 soft (see PR descriptions).

## Round 2 (Thomas, overnight: "do more designs for start", via Endministrator m80338): three NEW directions on both models, same setup (defaultBrief false, no subagents, draft PRs from feat/settings, one artifact each, no merge): 4 Tokyo flavour, 5 terminal/retro, 6 glanceable widgets. Branches design/{fable,astra}-{4-tokyo,5-retro,6-widgets}; PR titles "Design (<Model>): <direction> (#30)".
- Fable 5.2 (parallel, RUNNING): mcp:17f7156e (4 Tokyo), mcp:f3899391 (5 retro), mcp:c99d24fd (6 widgets).
- Astra 6.3 (codex/gpt-6.3-astra): ONE AT A TIME across the night (ChatGPT Plus 5h cap, shared tonight with Kroos and Skadi; wait for the reset if refused; never a paid API): mcp:9736da30 (4 Tokyo) RUNNING. TODO: when it finishes, launch astra-5 retro (design/astra-5-retro), then when that finishes astra-6 widgets (design/astra-6-widgets): same briefs as the Fable 5/6 ones, just with Astra's model + branch + "Design (Astra 6.3)" title. If T3/Codex refuses (limit), wait and retry later; report.
- Disk is ~84%: threads delete node_modules/dist at the end. Chore thread mcp:2a8224c9 removes finished round-1 worktrees (keeps branches). Check `df` result in its report; ask for more cleanup if still high.
- Bug review of #34/#35: Opus read-only thread mcp:a9352701 (branch tm/review-34-35, worktree to delete afterwards). When it reports: real bugs get fixed IN those PRs (fix #34 on feat/card-model, then #35 on feat/settings, in a bot-authored push; design PRs are based on feat/settings, so a #35 fix means design branches must be rebased/merged later: tell Thomas, or fix only if serious).
- Morning summary must add: the round-2 PRs (links, one line each), review findings, disk state.

## Other facts
- PR #31 MERGED (c9e1a59); live: Coolify deploys start from `main`; Coolify card works (11 apps; haha off on purpose). WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout /home/thomas/Projects/start clean on local `main`; stash@{0} + /home/thomas/start-uncommitted-backup-2026-12-18.patch are safety copies of the old temperature work (in main): ask Thomas before deleting. Leftover `bun server/index.ts` process (pid 4003628, root) on miina: not mine.
- Both #34 and #35 PR bodies contain an `@codesmith-bot` footer mention (from the default brief); harmless.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (miina is a VM; leave it).
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (now 3+3 round 1 + up to 3+3 round 2; update the body when round 2 lands), #11, #4 mobile (in #30), #2 cache (in #34).
