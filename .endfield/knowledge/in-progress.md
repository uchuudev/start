# start: in progress (2026-12-19, night)

## Round 1 DONE, waiting for THOMAS: #34, #35 + six design draft PRs #36-#41 (all green). Questions pending for him: which design/mix; may I merge #34 then #35; WaniKani token (403) and Fastmail env in Coolify; whether to rewrite history to scrub the live hostname that EARLIER VERSIONS of these notes contained (notes are now clean; git history keeps it; the page is tailnet-only).
- PR #34 (#32 card model) base main, head fb7194a. PR #35 (#33 settings) base feat/card-model, head 03e9ae6; covers #11. DATA_DIR=/app/data persistent volume in place. After #34/#35 merge: Perlica confirms deploy + /api/settings writable:true.
- Round 1 designs (draft, base feat/settings): Astra #36 calm, #37 dense, #38 soft; Fable #40 calm, #41 dense, #39 soft.

## Round 2 (overnight, "do more designs for start"): 4 Tokyo flavour, 5 terminal/retro, 6 glanceable widgets on both models; same setup (defaultBrief false, no subagents, draft PRs from feat/settings, one artifact each, no merge). Branches design/{fable,astra}-{4-tokyo,5-retro,6-widgets}.
- Fable (parallel, RUNNING): mcp:17f7156e (4), mcp:f3899391 (5), mcp:c99d24fd (6).
- Astra ONE AT A TIME (Plus 5h cap shared with Kroos and Skadi; never a paid API): mcp:9736da30 (4 Tokyo) RUNNING. TODO: when done launch astra-5 (design/astra-5-retro), then astra-6 (design/astra-6-widgets): same briefs as Fable 5/6, Astra model, "Design (Astra 6.3)" title.
- Disk 87% (16G free), unchanged after the worktree cleanup: flag to Perlica/Thomas in the morning summary.

## Review of #34/#35 (Opus read-only, done): no crash or secret-leak bugs. TO FIX before merging #35:
- #35 B1: failed first GET /api/settings leaves the panel editable showing defaults; a write then overwrites the server settings (use-settings.ts, settings-panel.tsx): disable all writes unless status === 'ready'.
- #35 B2: slow focus-reload GET can overwrite a just-saved change (use-settings.ts reload): generation counter, drop stale responses.
- #35 B3: deeply nested options of an unknown card id pass validation and make client settingsEqual overflow the stack (validate.ts): cap depth (~8).
- #35 risks: DNS rebinding passes the Origin check (optional ALLOWED_HOSTS env checked against Host on PUT); a second unreadable file overwrites the first .bak (timestamped names); last whole-document PUT wins across devices (ETag/If-Match + 409); currency base also in symbols accepted by the form.
- #34 risks: unvalidated X-Time-Zone churns the cache and hits CalDAV per request (validate/normalise); resolveOptions outside try can 500 /api/dashboard; fetches ignore ctx.signal (nit); stale tabs after deploy show 404 banners (nit).
- NEXT (TODO, not launched yet): one Opus fix thread: fix #34 items on feat/card-model, push (bot token, no force); then merge feat/card-model into feat/settings and fix #35 items; re-publish each PR's `evidence` artifact for the new head. Then design branches (based on feat/settings) need a merge of feat/settings; tell Thomas (the winner is rebased anyway).

## Other facts
- PR #31 MERGED (c9e1a59); the Coolify card works live. WaniKani token rejected (403), Fastmail env not set (Thomas's).
- Root checkout is clean on local `main`; a git stash and a backup patch in the home dir (old temperature work, already in main) are safety copies: ask Thomas before deleting.
- GitHub tokens in threads: `endfield-gh-token start` (default) and `endfield-gh-token --workflows start` ONLY for a push that touches .github/workflows. Never echo; never the stored login.
- Still open: CPU temperature n/a (VM; leave it).
- Issues: #27 (umbrella), #28 ai-dashboard usage card (ask Ptilopsis for API later), #29 plan, #32 (PR #34), #33 (PR #35), #30 design bake-off (round 1 + round 2; update the body when round 2 lands), #11, #4 mobile (in #30), #2 cache (in #34).
