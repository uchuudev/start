# start: decisions that still hold

- Stack stays Bun + React, deployed by Coolify from `main`. No Workers and no TypeScript 7 for now.
- Cards: calendar, currency, UK/Japan time, server, WaniKani, Coolify statuses. Top sites and countdown stay gone.
- No login on the API: the page is only reachable privately. Settings are shared across devices and hold no secrets; theme is per device.
- Plugins are not wanted now. A "custom card" (title and endpoint) may come later, so the card model keeps room for it.
- The repository is public and others should be able to use it: everything configurable comes from env, with a generic `.env.example`.
- Design: the Tokyo flavour is approved (icon-only header, cool white light mode, skyline lights in dark mode only). Treat it as the reference for visual work.
- Design competitions between models: each model works alone (explicit modelSelection, no standard brief, no subagents), one thread per design.
- Improvement pull requests wait for Thomas's review before merging.
- Running many threads at once has overloaded the machine before: keep to a few, and builds on boat.
