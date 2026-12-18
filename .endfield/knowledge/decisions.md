# start: Thomas's decisions for the revival (#27, 2026-12-18/19)

- Still wanted. Milestone 1 = the page as in #26, plus a WORKING Coolify card. Fresh branch `revive/milestone-1` from origin/dashboard (#26's commits); PR into main "supersedes #26"; #26 to be closed after merge. PR waits for Thomas's review (improvement + visual).
- Stack stays Bun + React + Coolify/Nixpacks (no Workers, no TS7 now).
- Cards wanted: calendar (Fastmail), currency, time in Japan, server, WaniKani, Coolify site statuses, settings (theme, show/hide cards, export/import = #11). Top sites/countdown can stay gone. ai-dashboard usage card is a follow-up: issue #28 (planning; ask Ptilopsis which ai-dashboard API to read).
- Access: home network/tailnet only, no auth. REPO IS PUBLIC: no secrets, hostnames, tailnet IPs, emails or personal data in code, docs, tests, fixtures or history. All config from env, generic .env.example, cards configurable/hidden when unconfigured so others can use it. Threads scan diff + history before the PR.
- Testing: "enough" (Vitest on server/services, tsc, build). CI on blacksmith-2vcpu-ubuntu-2404, push on main only + pull_request.
- Design: later. After the card backend is settled, plan a bake-off: one Fable 5.2 thread and one Astra 6.3 thread (Astra via the ChatGPT Plus/Codex login), each producing a design for Thomas to pick. Propose it to Endministrator first; do not launch unprompted.
- Temperature-sensor change from the root checkout: Thomas said commit it onto the new base ("better safe than sorry"). The thread exports it with `git -C <root> diff` and applies it in the worktree; the root checkout is never reset.
- GitHub from threads: `export GH_TOKEN=$(endfield-gh-token start)` (acts as uchuudev-endfield[bot]); push with `git -c credential.helper='!gh auth git-credential' push`; never the stored login.
