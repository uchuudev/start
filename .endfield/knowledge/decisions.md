# start: Thomas's decisions for the revival (#27, 2026-12-18/19)

## Order of work
1. Milestone 1 = PR #31, DONE (merged c9e1a59).
2. Milestone 2 = #29, planned with Thomas on 19 Dec, split into two PRs:
   - #32 (#29a) card model: server registry (id, title, isConfigured(env), fetch, timeout, cache TTL), client component registry, existing cards migrated without visual change, small per-card cache with stale-while-revalidate (#2). Where #28 plugs in. NOT started.
   - #33 (#29b) settings (depends on #32): versioned JSON in a file in DATA_DIR on the server (shared across his devices; Coolify persistent volume), GET/PUT /api/settings with validation + atomic writes, theme stays per device (localStorage), per-card options (clocks, currency base/targets, Coolify hide list, calendar look-ahead), settings UI with drag-and-drop ordering (keyboard accessible), versioned import/export with migration (covers #11), no secrets in settings. NOT started.
   - Thomas's answers: uses several devices; drag-and-drop wanted; UI-editable; plugins NOT now (maybe later a "custom card" = title + endpoint; keep room, don't build); caching wanted but low priority; two PRs.
3. Milestone 3 (~1.3) = #30: design bake-off, Fable 5.2 vs Astra 6.3 (Astra via ChatGPT Plus/Codex login), two threads on the same cards, screenshots as PR artifacts, Thomas picks. DEPENDS ON #29 (#32 + #33) merged. Propose launch via Endministrator first. Also covers mobile pass (#4).
- Follow-up: #28 ai-dashboard usage card (ask Ptilopsis for the API when wanted).
- All issues #28-#33 are planning/large: don't start without Thomas saying go. Next step: ask Thomas "go on #32?".

## Settled
- Stack stays Bun + React + Coolify/Nixpacks (no Workers, no TS7 now).
- Cards wanted: calendar (Fastmail), currency, time in Japan, server, WaniKani, Coolify site statuses, settings. Top sites/countdown stay gone.
- Access: home network/tailnet only, no auth. REPO IS PUBLIC: no secrets, hostnames, tailnet IPs, emails or personal data in code, docs, tests, fixtures or history. All config from env, generic .env.example, cards configurable/hidden when unconfigured so others can use it. Threads scan diff + history before the PR.
- Testing: "enough" (Vitest on server/services, tsc, build). CI on blacksmith-2vcpu-ubuntu-2404, push on main only + pull_request.
- Improvement PRs wait for Thomas's review; he said "looks good, merge and continue" for #31 (I merge only after his go-ahead on improvements).
- GitHub from threads: `export GH_TOKEN=$(endfield-gh-token start)` (acts as uchuudev-endfield[bot]); `--workflows` only for pushes touching .github/workflows; push with `git -c credential.helper='!gh auth git-credential' push`; never the stored login.
