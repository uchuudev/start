# Start

A self-hosted start page (new-tab page) for a home server. A small Bun server fetches everything server-side, so tokens never reach the browser, and a React page shows it as cards.

Version 11 is built for self-hosting: it shows the state of the server it runs on and the apps deployed next to it on Coolify, plus a few everyday things.

## Cards

| Card | Shows | Needs |
| --- | --- | --- |
| Time | UK and Japan clocks | nothing |
| Calendar | Next events from one or more CalDAV calendars (Fastmail or any CalDAV server), in the browser's time zone | `FASTMAIL_CALDAV_*` |
| Currency | Exchange rates from [Frankfurter](https://frankfurter.dev) | nothing (optional `CURRENCY_*`) |
| WaniKani | Reviews due now, lessons, the next review waves | `WANIKANI_API_TOKEN` |
| Server | Host CPU, temperature, memory, disk, load | nothing (optional `SYSTEM_TEMPERATURE_*`) |
| Coolify | Applications and services with their status (running, degraded, exited) and links | `COOLIFY_API_URL`, `COOLIFY_API_TOKEN` |

Configure only the cards you want; cards without their variables are hidden.

### Settings

The gear button opens the settings: a light/dark/system theme and a switch per card, plus export/import/reset as a small JSON file (`{"theme": "dark", "hiddenCards": ["wanikani"]}`). Settings are stored in the browser (`localStorage`), so each browser has its own. Cards that are not configured on the server are hidden automatically and marked "not configured" in the settings. The settings format is provisional: #33 moves settings to the server (shared between devices) with card order and per-card options.

### API and caching

The page reads three endpoints (all `GET`, JSON):

| Endpoint | Returns |
| --- | --- |
| `/api/cards` | Every card with its id, title, description and whether it is configured. No env values. |
| `/api/dashboard` | The data of every configured server card, keyed by card id. |
| `/api/dashboard/<id>` | One card's data; `404` for unknown cards, unconfigured cards and cards that render in the browser only (Time). |

Each card has its own timeout; a slow or failing upstream turns into an error message in that card only. Upstream responses are cached in memory per card (Coolify 30 s, WaniKani 60 s, Calendar 90 s, Currency 1 h; Server metrics are live). After that a card is served from the cache once more while it reloads in the background (stale-while-revalidate), for at most a few minutes (6 h for currency rates); failures are never cached.

## Quick start

Needs [Bun](https://bun.sh) 1.2+ (and Node 22.12+ for the Vite/Vitest tooling).

```sh
bun install
cp .env.example .env   # fill in the cards you want
bun run dev            # Vite dev server with the API, on http://localhost:5173
```

Production:

```sh
bun run build          # type-check and build into dist/
bun run start          # serve dist/ and /api on PORT (default 3000)
```

Other scripts: `bun run check` (TypeScript), `bun run test` (Vitest), `bun run test:watch`.

## Environment variables

All variables are optional; see [`.env.example`](.env.example).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port for `bun run start`. |
| `DASHBOARD_DEBUG_ERRORS` | `false` | `true` shows raw upstream error messages in the cards. Debugging only. |
| `BUILD_ID` | version + start time | Sent with every `/api` response (`X-Start-Build`, and `buildId` in `/api/cards` and `/api/dashboard`). Open tabs reload once when it changes, so they pick up a new deploy. |
| `COOLIFY_API_URL` | | Coolify base URL (`COOLIFY_URL` also works). `/api/v1` is added when missing. |
| `COOLIFY_API_TOKEN` | | Coolify API token with read access. |
| `COOLIFY_TAG` | | Only list resources with this tag. |
| `COOLIFY_INCLUDE_SERVICES` | `true` | `false` lists applications only. |
| `COOLIFY_TIMEOUT_MS` | `5000` | Coolify request timeout. |
| `FASTMAIL_CALDAV_USERNAME` | | CalDAV username (`FASTMAIL_EMAIL` also works). |
| `FASTMAIL_CALDAV_PASSWORD` | | CalDAV app password. |
| `FASTMAIL_CALDAV_URL` | | Calendar collection URL. |
| `FASTMAIL_CALDAV_URLS` | | Several calendar URLs, comma separated (instead of `FASTMAIL_CALDAV_URL`). |
| `FASTMAIL_CALENDAR_LIMIT` | `6` | Number of events to show. |
| `FASTMAIL_CALENDAR_LOOKAHEAD_DAYS` | `31` | How far ahead to look. |
| `CURRENCY_BASE` | `GBP` | Base currency (ISO code). |
| `CURRENCY_SYMBOLS` | `USD,JPY,EUR` | Currencies to show, comma separated. |
| `WANIKANI_API_TOKEN` | | WaniKani API token (read-only is enough). |
| `SYSTEM_TEMPERATURE_ROOT` | `/sys` | Where to look for `class/thermal` and `class/hwmon`, e.g. a host `/sys` mounted into a container. |
| `SYSTEM_TEMPERATURE_PATH` | | Force one sensor file (`temp*_input` or a thermal zone's `temp`). |

### Temperature

The server card picks the most CPU-like sensor from Linux thermal zones and hwmon (package/Tctl first, then other CPU sensors; NVMe, GPU and ACPI sensors last). Containers need the host's sensor files: if `/sys` is not visible to the app, mount the host's `/sys` read-only (for example at `/host/sys`) and set `SYSTEM_TEMPERATURE_ROOT=/host/sys`. Virtual servers often have no temperature sensors at all; the card then shows `n/a`.

## Deploy with Coolify (Nixpacks)

The repo ships a [`nixpacks.toml`](nixpacks.toml): Coolify installs with `bun install --frozen-lockfile`, builds with `bun run build` and starts `bun run start`.

1. Create an application from this repository with the Nixpacks build pack.
2. Set the port to `3000` (or set `PORT`).
3. Add the environment variables for the cards you want. Mark tokens and passwords as secrets.
4. Deploy. Pushes to `main` redeploy when automatic deployment is on.

## Security

`/api` has **no authentication**. Anyone who can reach the page can read your calendar events, WaniKani counts, Coolify app names and statuses, and the server's hostname and metrics. Run it only on a private network (LAN or a tailnet such as Tailscale), not on the public internet, or put it behind an authenticating proxy.

What the API does and does not expose:

- Tokens and passwords stay on the server. Responses never contain them, the Coolify URL, or raw upstream responses.
- Error messages in cards are fixed, safe texts ("Coolify rejected the API token"), unless `DASHBOARD_DEBUG_ERRORS=true`.
- `/api` only answers `GET` for a fixed list of cards; it does not proxy arbitrary URLs.

## New-tab page in Helium

[Helium](https://helium.computer) can use this as its new-tab page: open `helium://flags/#custom-ntp` and set it to the address where you host the page.

## Development

See [`AGENTS.md`](AGENTS.md) for the layout and conventions.
