# start: in progress (2026-12-19, night)

## HOLD v2 (Endministrator): miina overloaded; keep at most ONE thread running (the Opus fix thread mcp:ac45dcd0); launch NOTHING NEW until Thomas is up / the hold lifts. All four design threads are now PAUSED cleanly (node_modules/dist deleted, servers stopped). To resume: message the same thread ("continue where you left off, servers in the BACKGROUND, finish: screenshots, draft PR, artifact for the head sha, CI green"), ONE at a time (Astra one at a time, never a paid API). Check `git status`/worktree first.
- Fable Tokyo mcp:17f7156e: committed locally 6da9ba2 on design/fable-4-tokyo, NOT pushed, no PR (check/test 156 passed; needs screenshots, push, draft PR, artifact, CI).
- Fable retro mcp:f3899391: draft PR #43 https://github.com/uchuudev/start/pull/43 head 74c083f, CI green, but the screenshot artifact is NOT uploaded yet (JPEGs ready in a scratch dir under /tmp; resume: build HTML, PUT evidence with the head sha).
- Fable widgets mcp:c99d24fd: committed locally 016e592 on design/fable-6-widgets (4x3 bento grid, state-coloured tiles, bundled font), NOT pushed, no PR; needs screenshots (incl. tablet), tests, build, push, PR, artifact, CI.
- Astra retro mcp:c981dd43: committed locally 0a3986a on design/astra-5-retro, type-check passed, NOT pushed, no PR; needs visual review, screenshots, tests, build, push, PR, artifact, CI.
- Astra widgets (astra-6): NOT launched. Brief: same as Fable 6, Astra model codex/gpt-6.3-astra, branch design/astra-6-widgets, title "Design (Astra 6.3): glanceable widgets (#30)", add tablet 1024x768 shot.
- Caveat: the Fable retro thread ran `pkill -f "bun server/index.ts"` around 00:12, which may have killed another designer's server; if a resumed thread has a dead server, restart it in the background.

## Round 1 DONE, waiting for THOMAS: #34, #35 + six design draft PRs #36-#41 (all green). Questions pending for him: which design/mix; may I merge #34 then #35; WaniKani token (403) and Fastmail env in Coolify; whether to rewrite history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are now clean; git history keeps it; the page is tailnet-only).
- PR #34 (#32 card model) base main, head fb7194a (before fixes). PR #35 (#33 settings) base feat/card-model, head 03e9ae6 (before fixes); covers #11. DATA_DIR=/app/data persistent volume in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true.
- Round 1 designs (draft, base feat/settings): Astra #36 calm, #37 dense, #38 soft; Fable #40 calm, #41 dense, #39 soft. Round 2 done so far: Astra Tokyo #42 (head 08aeafe, CI green); Fable retro #43 (see above).
- Review fixes (fix thread mcp:ac45dcd0 RUNNING): #34 X-Time-Zone validation, resolveOptions in try, ctx.signal, stale-tab buildId; #35 writes only when ready, stale-GET generation counter, nesting-depth cap, timestamped .bak, ALLOWED_HOSTS, ETag/If-Match 409, currency base/symbols. Re-publishes `evidence` artifacts. Design PRs are based on the OLD feat/settings head: merge the new one into the winner later. When it finishes: verify both PRs on GitHub (CI green, artifact commit_oid = head).

## Morning summary must add: round-2 PRs (#42, #43, plus the rest when resumed), review findings and fix results, disk (87%, 16G free), overload lesson (never more than ~3-4 start threads in parallel).

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout is clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it).
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (round 1 + round 2; update the body when round 2 lands), #11, #4 mobile (in #30), #2 cache (in #34).
