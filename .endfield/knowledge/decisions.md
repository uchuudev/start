# start: Thomas's decisions for the revival (#27, 2026-12-18/19)

## Order of work (Thomas, 19 Dec)
1. Milestone 1 (running, branch revive/milestone-1): #26 as base + working Coolify card + minimal provisional settings + audit fixes + Vitest + Blacksmith CI + temperature commit. PR notes what is provisional.
2. Milestone 2 = #29: card model and settings backend (how cards are defined, configured, saved; settings storage; import/export, covers #11; where #28 plugs in). Plan with Thomas first.
3. Milestone 3 (~1.3) = #30: design bake-off, Fable 5.2 vs Astra 6.3 (Astra via ChatGPT Plus/Codex login), two threads on the same cards, screenshots as PR artifacts, Thomas picks. DEPENDS ON #29 merged. Propose launch via Endministrator first. Also covers mobile pass (#4).
- Follow-ups: #28 ai-dashboard usage card (ask Ptilopsis for the API when wanted). All are planning/large: Thomas plans before anyone starts.

## Settled
- Still wanted. Fresh branch `revive/milestone-1` from origin/dashboard (#26's commits); PR into main "supersedes #26"; #26 closed after merge. PR waits for Thomas's review (improvement + visual).
- Stack stays Bun + React + Coolify/Nixpacks (no Workers, no TS7 now).
- Cards wanted: calendar (Fastmail), currency, time in Japan, server, WaniKani, Coolify site statuses, settings. Top sites/countdown stay gone.
- Access: home network/tailnet only, no auth. REPO IS PUBLIC: no secrets, hostnames, tailnet IPs, emails or personal data in code, docs, tests, fixtures or history. All config from env, generic .env.example, cards configurable/hidden when unconfigured so others can use it. Threads scan diff + history before the PR.
- Testing: "enough" (Vitest on server/services, tsc, build). CI on blacksmith-2vcpu-ubuntu-2404, push on main only + pull_request.
- Temperature-sensor change from the root checkout: Thomas said commit it onto the new base ("better safe than sorry"). The thread exports it with `git -C <root> diff` and applies it in the worktree; the root checkout is never reset.
- GitHub from threads: `export GH_TOKEN=$(endfield-gh-token start)` (acts as uchuudev-endfield[bot]); push with `git -c credential.helper='!gh auth git-credential' push`; never the stored login.
