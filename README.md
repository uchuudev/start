# Start

A self-hosted start page (new-tab page) for a home server. A small Bun server fetches everything server-side, so tokens never reach the browser, and a React page shows it as cards.

Version 11 is built for self-hosting: it shows the state of the server it runs on and the apps deployed next to it on Coolify, plus a few everyday things.

## Cards

| Card | Shows | Needs |
| --- | --- | --- |
| Time | Clocks for the time zones you choose (UK and Japan by default) | nothing |
| Calendar | Next events from one or more CalDAV calendars (Fastmail or any CalDAV server), in the browser's time zone | `FASTMAIL_CALDAV_*` |
| Currency | Exchange rates from [Frankfurter](https://frankfurter.dev) | nothing (optional `CURRENCY_*`) |
| WaniKani | Reviews due now, lessons, the next review waves | `WANIKANI_API_TOKEN` |
| Server | Host CPU, temperature, memory, disk, load | nothing (optional `SYSTEM_TEMPERATURE_*`) |
| Coolify | Applications and services with their status (running, degraded, exited) and links | `COOLIFY_API_URL`, `COOLIFY_API_TOKEN` |

Configure only the cards you want; cards without their variables are hidden.

### Settings

The gear button opens the settings:

- **Theme** (light, dark or system). Stored per device, in the browser.
- **Cards**: drag a card by its handle to change the order (with a mouse, a finger, or the keyboard: focus the handle, press Space, move with the arrow keys, press Space again), switch cards on or off, and open a card's options:

  | Card | Options |
  | --- | --- |
  | Time | Clocks: a label and an IANA time zone each (1 to 8) |
  | Calendar | Look-ahead in days, number of events |
  | Currency | Base currency, currencies to compare with |
  | Coolify | Applications or services to hide, by name or uuid |

  Options left at their default follow the env variables (for example `CURRENCY_BASE`). Cards that are not configured on the server stay hidden and are marked "not configured (see .env.example)".
- **Backup**: export the settings as a JSON file, import one, or reset everything to the defaults.

Everything except the theme is **shared**: it is stored on the server in `DATA_DIR/settings.json`, so every device that opens the page sees the same cards. Settings never contain tokens, passwords or URLs (those stay in env), so an export is safe to share. The file looks like this:

```json
{
  "version": 1,
  "cards": [
    { "id": "coolify", "visible": true, "options": { "hidden": ["old-app"] } },
    { "id": "time", "visible": true, "options": { "clocks": [{ "label": "UK", "timeZone": "Europe/London" }] } },
    { "id": "wanikani", "visible": false }
  ]
}
```

The order of `cards` is the display order; cards missing from the list (for example a card added in a newer version) appear at the end, and entries for cards this version does not know are kept but ignored. Importing an older file migrates it, including the browser-only `{"theme": …, "hiddenCards": […]}` format of earlier versions; settings saved that way in a browser are moved to the server once, the first time the page loads. If the settings file is unreadable, the page uses the defaults and keeps the bad file as `settings.json.<time>.bak` (the newest 5 are kept); a file that cannot be opened at all stays in place until the next save, which keeps it the same way. If `DATA_DIR` is not writable, the settings panel says so and changes are turned off.

### API and caching

The page uses these endpoints (JSON):

| Endpoint | Returns |
| --- | --- |
| `GET /api/cards` | Every card with its id, title, description, default options and whether it is configured. No secrets. |
| `GET /api/dashboard` | The data of every configured server card that the settings do not hide, keyed by card id. |
| `GET /api/dashboard/<id>` | One card's data, with its options from the settings; `404` for unknown cards, unconfigured cards and cards that render in the browser only (Time). |
| `GET /api/settings` | `{ settings, storage }`: the settings document and `storage: { writable, persisted, recovered }`. |
| `PUT /api/settings` | Saves a whole version 1 document (body as above, `Content-Type: application/json`, at most 64 KiB) and returns it like `GET`. Send the `ETag` of the last `GET` as `If-Match` to save only if nobody changed the settings since: otherwise `409` with the current settings (the page does this; without `If-Match` the save always applies). `400` with a message for invalid settings, `403` for cross-origin requests, `413` too large, `415` not JSON, `503` when the settings could not be saved. |

With `ALLOWED_HOSTS` set, every endpoint answers `403` for other host names.

An open page asks for its cards every minute while it is visible. A hidden tab asks for nothing and catches up when you return to it.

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

Other scripts:

- `bun run check`: everything CI runs (private-data scan, TypeScript, Vitest, build). `bun run typecheck`, `bun run test` and `bun run test:watch` run parts of it.
- `echo '{}' | bun scripts/check-private.ts --hook`: installs the git pre-push hook that scans the commits of every push. Once per clone; Claude Code does it by itself. The hook needs `bun` on the `PATH`.
- `bun run dev:sample`: the page with made-up data in every card. Reads no `.env` and saves settings in a temporary directory.
- `bun run shots`: screenshots of the approved design and of your working tree, on desktop and phone, light and dark, compared side by side in `.shots/`. Uses Playwright's Chromium, or else an installed Google Chrome; with neither, run `bunx playwright-core install --with-deps chromium` once.

## Environment variables

All variables are optional; see [`.env.example`](.env.example).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port for `bun run start`. |
| `DASHBOARD_DEBUG_ERRORS` | `false` | `true` shows raw upstream error messages in the cards. Debugging only. |
| `DATA_DIR` | `./data` | Directory for the shared settings (`settings.json`). Must be writable and, in a container, a persistent volume. |
| `ALLOWED_HOSTS` | | Optional comma-separated `host` or `host:port` list (an entry without a port matches any port): the names you open the page with. When set, `/api` answers only when the `Host` header is one of them. `localhost`, `127.0.0.1` and `[::1]` can always read, but must be listed to save settings. The page's own files are served for any host. Unset: any host. |
| `BUILD_ID` | version + start time | Sent with every `/api` response (`X-Start-Build`, and `buildId` in `/api/cards` and `/api/dashboard`). Open tabs reload once when it changes, so they pick up a new deploy. |
| `COOLIFY_API_URL` | | Coolify base URL. The card is off without it. `/api/v1` is added when missing. |
| `COOLIFY_API_TOKEN` | | Coolify API token with read access. |
| `COOLIFY_TAG` | | Only list applications and services with this tag, written as Coolify shows it (lower case). For services this needs Coolify 4.2 or newer and one extra request per service, repeated every 5 minutes. |
| `COOLIFY_INCLUDE_SERVICES` | `true` | `false` lists applications only. Use it when your Coolify version or token cannot list services, which the card otherwise reports as an error. |
| `COOLIFY_TIMEOUT_MS` | `5000` | Coolify request timeout in milliseconds, at most `30000`. |
| `FASTMAIL_CALDAV_USERNAME` | | CalDAV username (`FASTMAIL_EMAIL` also works). |
| `FASTMAIL_CALDAV_PASSWORD` | | CalDAV app password. |
| `FASTMAIL_CALDAV_URL` | | Calendar collection URL. |
| `FASTMAIL_CALDAV_URLS` | | Several calendar URLs, comma separated (instead of `FASTMAIL_CALDAV_URL`). |
| `FASTMAIL_CALENDAR_LIMIT` | `6` | Number of events to show (1 to 50). |
| `FASTMAIL_CALENDAR_LOOKAHEAD_DAYS` | `31` | How many days ahead to look (1 to 366). |
| `CURRENCY_BASE` | `GBP` | Base currency (ISO code). |
| `CURRENCY_SYMBOLS` | `USD,JPY,EUR` | Currencies to show, comma separated (at most 20). |
| `WANIKANI_API_TOKEN` | | WaniKani API token (read-only is enough). |
| `SYSTEM_TEMPERATURE_ROOT` | `/sys` | Where to look for `class/thermal` and `class/hwmon`, e.g. a host `/sys` mounted into a container. |
| `SYSTEM_TEMPERATURE_PATH` | | Force one sensor file (`temp*_input` or a thermal zone's `temp`). |

### Temperature

The server card picks the most CPU-like sensor from Linux thermal zones and hwmon (package/Tctl first, then other CPU sensors; NVMe, GPU and ACPI sensors last). Containers need the host's sensor files: if `/sys` is not visible to the app, mount the host's `/sys` read-only (for example at `/host/sys`) and set `SYSTEM_TEMPERATURE_ROOT=/host/sys`. Virtual servers often have no temperature sensors at all; the card then shows `n/a`.

## Deploy with Coolify (Nixpacks)

The repo ships a [`nixpacks.toml`](nixpacks.toml): Coolify installs with `bun install --frozen-lockfile`, runs `bun run check` (everything CI runs, including the build) and starts `bun run start`. If the install or a check fails, the build fails and the running app stays up. Leave Coolify's own install, build and start commands empty and set no `NIXPACKS_*_CMD` variables, because they replace the commands in the file.

CI and the deploy use the Bun version in `packageManager` in `package.json`. To change it, also set `nixpkgsArchive` in `nixpacks.toml` to a nixpkgs commit that has that version; the deploy stops if the two differ.

1. Create an application from this repository with the Nixpacks build pack.
2. Set the port to `3000` (or set `PORT`).
3. Add the environment variables for the cards you want. Mark tokens and passwords as secrets.
4. Add a **persistent storage** volume for the settings, for example mounted at `/app/data` (the default `DATA_DIR` inside the Nixpacks image, whose working directory is `/app`), or mount it elsewhere and set `DATA_DIR` to that path. Without a volume the settings are lost on every redeploy.
5. If you set `ALLOWED_HOSTS`, list every name you open the page with. The check uses the `Host` header, so a reverse proxy must pass the original one on. Point health checks at `/`, which answers for any host; `/api` paths also work for checks that use `localhost`.
6. Deploy. Pushes to `main` redeploy when automatic deployment is on.

To go back to an earlier version, open the application's **Rollback** page in Coolify and pick a previous image, then revert the bad commit on `main` so the next deploy does not bring it back.

## Security

`/api` has **no authentication**. Anyone who can reach the page can read your calendar events, WaniKani counts, Coolify app names and statuses, and the server's hostname and metrics, and **anyone on the network can change the shared settings** (card order, visibility and options). Run it only on a private network (LAN or a tailnet such as Tailscale), not on the public internet, or put it behind an authenticating proxy.

What the API does and does not expose:

- Tokens and passwords stay on the server. Responses never contain them, the Coolify URL, or raw upstream responses.
- Error messages in cards are fixed, safe texts ("Coolify rejected the API token"), unless `DASHBOARD_DEBUG_ERRORS=true`.
- `/api` only answers `GET` for a fixed list of cards; it does not proxy arbitrary URLs.
- The only write is `PUT /api/settings`. It accepts only `Content-Type: application/json` and rejects requests whose `Origin` or `Sec-Fetch-Site` show they come from another site, so other web pages cannot change your settings through your browser. Set `ALLOWED_HOSTS` to the names you open the page with to have the API answer only to those. No CORS headers are sent, and API responses are `Cache-Control: no-store`. Settings are validated strictly, limited to 64 KiB, and written atomically (temporary file, then rename).
- Settings never contain secrets; per-card options are plain values such as currency codes and time zones.

## New-tab page in Helium

[Helium](https://helium.computer) can use this as its new-tab page: open `helium://flags/#custom-ntp` and set it to the address where you host the page.

## Development

A card is an id and types in `src/types/cards.ts`, a server file in `server/cards/` and a component in `src/components/dashboard/`. Add the id first: `bun run typecheck` then lists what is missing. See [`AGENTS.md`](AGENTS.md) for the rules the code does not show.
