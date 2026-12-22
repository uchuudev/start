# start: decisions that still hold

- Stack is Bun + React, deployed by Coolify from `main`. No Workers and no TypeScript 7 for now.
- Cards: calendar, currency, UK/Japan time, server, WaniKani, Coolify statuses. Top sites and countdown stay gone.
- No login on the API; it is meant for a private network. Settings are shared across devices and hold no secrets; theme is per device.
- No plugins for now. A "custom card" (title and endpoint) may come later, so the card model keeps room for it.
- The repository is public and others should be able to use it: everything configurable comes from env, with a generic `.env.example`.
- The Tokyo design is the reference for visual work: icon-only header, cool white light mode, skyline lights in dark mode only.
- Design comparisons between models: each model works alone (explicit modelSelection, no standard brief, no subagents), one thread per design.
- Improvement pull requests wait for review before merging.
- CI runs on Blacksmith.
- Keep concurrent threads few, with builds on boat.
- Until the notes move somewhere private, they hold only technical facts fit for anyone to read. Commit messages carry no private details, since nothing scans them.
