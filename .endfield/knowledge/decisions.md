# start: Thomas's decisions for the revival (#27, 2026-12-18/19)

## Order of work
1. Milestone 1 = PR #31, DONE (merged c9e1a59).
2. Milestone 2 = #29, planned with Thomas on 19 Dec, two PRs, BUILT (open, green, not merged): #32 -> PR #34 (card model: server registry, client registry, per-card cache with SWR, GET /api/cards), #33 -> PR #35 (settings: server file in DATA_DIR, GET/PUT /api/settings, per-card options, drag-and-drop, versioned import/export, covers #11, no secrets in settings, theme per device).
   - Thomas's answers: uses several devices; drag-and-drop wanted; UI-editable; plugins NOT now (maybe later a "custom card" = title + endpoint; keep room, don't build); caching wanted but low priority; two PRs.
3. Milestone 3 (~1.3) = #30: design bake-off. Round 1: SIX designs, 3 Fable 5.2 + 3 Astra 6.3, each model working alone, same three directions (calm minimal, dense control room, soft and friendly), draft PRs #36-#41 on top of #35. Round 2 (overnight, "do more designs"): Tokyo flavour, terminal/retro, glanceable widgets on both models. Thomas picks one (or a mix); then close the rest, rebase the winner after #34/#35 merge, then mobile pass (#4).
- Follow-up: #28 ai-dashboard usage card (ask Ptilopsis for the API when wanted).
- Thomas (19 Dec): "fairly happy for you to do #32 and #33 independently of my approvals": I proceeded and stacked, but did NOT merge them; ask him whether I may merge #34/#35 (his answer pending).

## Settled
- Stack stays Bun + React + Coolify/Nixpacks (no Workers, no TS7 now).
- Cards wanted: calendar (Fastmail), currency, time in Japan, server, WaniKani, Coolify site statuses, settings. Top sites/countdown stay gone.
- Access: home network/tailnet only, no auth. REPO IS PUBLIC: no secrets, hostnames, tailnet IPs, emails or personal data in code, docs, tests, fixtures, history, AND THESE NOTES (they live in the repo: never write the live hostname, local paths, machine details or process ids here). All config from env, generic .env.example, cards configurable/hidden when unconfigured so others can use it. Threads scan diff + history before the PR.
- Testing: "enough" (Vitest on server/services, tsc, build). CI on blacksmith-2vcpu-ubuntu-2404, push on main only + pull_request.
- Improvement PRs wait for Thomas's review; he said "looks good, merge and continue" for #31 (I merge only after his go-ahead on improvements).
- Design threads: Thomas wants the models to COMPETE on design: launch with defaultBrief false + explicit modelSelection, no subagents. Fable 5.2 = claudeAgent/claude-fable-5-2; Astra 6.3 = codex/gpt-6.3-astra (worked). Astra is on ChatGPT Plus (tight 5h cap): one at a time, never a paid API.
- GitHub from threads: `export GH_TOKEN=$(endfield-gh-token start)` (acts as the Endfield bot); `--workflows` only for pushes touching .github/workflows; push with `git -c credential.helper='!gh auth git-credential' push`; never the stored login.
