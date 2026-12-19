# start: in progress (2026-12-19, night)

## HOLD v2 (Endministrator, 19 Dec night): miina overloaded AGAIN. Keep at most ONE thread running; interrupt the others if possible (t3_thread_send stop, or let them finish one at a time); launch NOTHING NEW until Thomas is up. T3 itself was UNREACHABLE when I tried to list/stop threads (timeouts): retry later; do not retry in a loop. When T3 is back: list running start threads, then stop all but one. Suggested keep order: the Opus fix thread mcp:ac45dcd0 (mid-push to PR branches: interrupting could leave feat/card-model or feat/settings half-updated; check its state first), then none of the designs.
- Threads that may still be running: fix thread mcp:ac45dcd0 (review fixes on #34/#35); Fable round 2: mcp:17f7156e (Tokyo), mcp:f3899391 (retro), mcp:c99d24fd (widgets); Astra retro mcp:c981dd43 (resumed after a transport timeout). astra-6 widgets NOT launched.
- If a thread is stopped mid-way, its worktree/branch may be unpushed or partly pushed: check before relaunching; resume by messaging the same thread later.

## Round 1 DONE, waiting for THOMAS: #34, #35 + six design draft PRs #36-#41 (all green). Questions pending for him: which design/mix; may I merge #34 then #35; WaniKani token (403) and Fastmail env in Coolify; whether to rewrite history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are now clean; git history keeps it; the page is tailnet-only).
- PR #34 (#32 card model) base main, head fb7194a (before fixes). PR #35 (#33 settings) base feat/card-model, head 03e9ae6 (before fixes); covers #11. DATA_DIR=/app/data persistent volume in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true.
- Round 1 designs (draft, base feat/settings): Astra #36 calm, #37 dense, #38 soft; Fable #40 calm, #41 dense, #39 soft.
- Review fixes planned (fix thread): #34 X-Time-Zone validation, resolveOptions in try, ctx.signal, stale-tab buildId; #35 writes only when ready, stale-GET generation counter, nesting-depth cap, timestamped .bak, ALLOWED_HOSTS, ETag/If-Match 409, currency base/symbols. Re-publish `evidence` artifacts after. Design PRs are based on the OLD feat/settings head: merge the new one into the winner later.

## Round 2 (overnight, "do more designs for start"): 4 Tokyo flavour, 5 terminal/retro, 6 glanceable widgets on both models; defaultBrief false, no subagents, draft PRs from feat/settings, one artifact each, no merge. Branches design/{fable,astra}-{4-tokyo,5-retro,6-widgets}. Astra: astra-4 DONE = draft PR #42 (head 08aeafe, CI green). Astra one at a time (Plus cap; never a paid API). astra-6 widgets brief: same as Fable 6, Astra model (codex/gpt-6.3-astra), "Design (Astra 6.3): glanceable widgets (#30)", add tablet 1024x768.
- Disk 87% (16G free): flag to Perlica/Thomas in the morning summary. miina overloaded twice tonight (load 160, OOM) by ~15 parallel threads: lesson: never run more than ~3-4 start threads in parallel; stagger.

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout is clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it).
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (round 1 + round 2; update the body when round 2 lands), #11, #4 mobile (in #30), #2 cache (in #34).
