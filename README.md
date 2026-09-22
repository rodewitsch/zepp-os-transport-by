# Остановка – Transport BY Zepp OS Mini Program

A Zepp OS Mini Program for **Amazfit Bip 6**, **Amazfit Balance 2**, **Amazfit T-Rex 3**, **Amazfit T-Rex 3 Pro**, **Amazfit Active 2**, and **Amazfit Bip Max** that shows
real-time public transport arrival predictions from [transport-by.app](https://transport-by.app/),
the official passenger transport app for the Republic of Belarus.

## Features

- **Multi-device** – supports Amazfit Bip 6 (390 px), Balance 2 (480 px), T-Rex 3 (480 px), T-Rex 3 Pro (480 px), Active 2 (466 px), and Bip Max (432 px)
- **Bilingual UI (ru/en)** – follows the phone/watch language automatically, with an explicit language switch in the phone settings
- **Round screen support** – safe-area calculations for circular watch bezels
- **Favourite stops** – save bus/tram/trolleybus/minibus/metro stops on the watch
- **Live arrivals** – see upcoming vehicles with minutes-until-arrival, colour-coded by transport type
- **Transport type filter** – choose in the phone settings which transport types to show (bus, trolleybus, tram, minibus, metro); minibuses are hidden by default
- **Auto-refresh** – arrivals update automatically at a configurable interval (15 s, 30 s, 1 min, 2 min or 5 min; default 30 s)
- **Bright screen** – screen stays on and palm/drop-wrist sleep is disabled while viewing arrivals
- **Stop search** – search stops by name on the watch using the on-device keyboard, or in the Zepp phone app Settings UI
- **Swipe to delete** – swipe a stop card left on the home screen to reveal a red 🗑 delete area
- **Route summaries** – when searching, each stop shows its available routes with destination names (e.g. `91→Веснинка`)
- **Favourites sync** – favourites added/removed on the watch are synced to the phone Settings UI and vice versa
- **Phone settings** – dark/light theme toggle, refresh-interval selection and per-transport-type visibility toggles in the Zepp app Settings UI
- **Favourites management on phone** – reorder stops with ▲/▼, colour-coded route badges, expandable route details (ⓘ) and a delete confirmation dialog
- **Offline safe** – graceful error messages when offline or API unavailable

## Supported devices

| Device | Design width | Screen shape | Device sources |
|--------|-------------|-------------|----------------|
| Amazfit Bip 6 | 390 px | Square | `9765120`, `9765121`, `10158337` |
| Amazfit Balance 2 | 480 px | Round | `9568512`, `9568513`, `9568515` |
| Amazfit T-Rex 3 | 480 px | Round | `8716544`, `8716545`, `8716547` |
| Amazfit T-Rex 3 Pro | 480 px | Round | `10551552`, `10551553`, `10551555` |
| Amazfit Active 2 | 466 px | Round | `8913152`, `8913153`, `8913155`, `8913159`, `10092800`, `10092801`, `10092803`, `10092807` |
| Amazfit Bip Max | 432 px | Square | `11206915` |

## App structure

```
zepp-os-transport-by-app/
├── app.json                 ← Multi-target Mini Program configuration (6 device targets)
├── app.js                   ← App lifecycle & global data
├── package.json
├── jsconfig.json
├── CHANGELOG.md
├── README.md
├── app-side/
│   └── index.js             ← Companion service (runs on phone; all HTTP requests made here)
├── page/
│   ├── home/index.js        ← Favourite stops list (entry point); swipe-to-delete cards, favourites sync
│   ├── arrivals/index.js    ← Live arrival board for a selected stop; auto-refresh at configured interval
│   └── add-stop/index.js    ← Search & add a new favourite stop from the watch (on-device keyboard)
├── setting/
│   └── index.js             ← Zepp Settings App UI (runs on phone); stop search, favourites management (reorder, route details, delete confirmation), theme & refresh-interval settings
├── utils/
│   ├── analytics.js         ← GA4 Measurement Protocol client (screen views, events)
│   ├── analytics-settings.js ← GA4 events for the phone Settings App (settingsStorage relay)
│   ├── constants.js         ← Device-aware layout constants (screen size, safe zones, colours, fonts)
│   ├── i18n.js              ← Localization dictionaries (ru/en), `t()` and locale helpers
│   ├── language.js          ← Watch-side language resolution (phone choice → phone locale → watch language)
│   ├── preloader.js         ← Deferred-render gate: black full-screen loading state shown during page transitions
│   ├── storage.js           ← LocalStorage helpers for favourites & settings
│   ├── timing.js            ← minHoldMs(): keep loading states visible a minimum time
│   └── transport-types.js   ← Transport type constants, labels/colours and route-filtering helpers
├── assets/
│   ├── bip6/                ← Bip 6 device assets (icons, images)
│   ├── balance2/            ← Balance 2 device assets (icons, images)
│   ├── trex3/               ← T-Rex 3 device assets
│   ├── trex3pro/            ← T-Rex 3 Pro device assets
│   ├── active2/             ← Active 2 device assets
│   └── bipmax/              ← Bip Max device assets
```

## How it works

```
Watch (Device App)              Phone (App-Side / Settings)       Internet
──────────────────              ───────────────────────────       ───────
home page
[tap stop]
arrivals page ──GET_ARRIVALS──► app-side/index.js
                                │  POST /api/GetScoreboard ──────► transport-by.app
                                │  ◄───────────────────────────── JSON / NDJSON
◄────── arrivals data ──────────┘

Settings App (phone)
[type stop name]
                  searchRequest ──► app-side/index.js (settingsStorage listener)
                                    │  POST /api/Search ──────────► transport-by.app
                                    │  POST /api/GetStopRouts ────► transport-by.app
                                    │  ◄──────────────────────────  results
                  searchResults ◄───┘  (written back to settingsStorage)
Settings App re-renders with results
[tap +] → favourite saved to settingsStorage
                      ─── GET_FAVORITES ──► app-side syncs to device LocalStorage
```

Network requests are made exclusively in the **companion** (`app-side/index.js`) because the
Zepp OS device does not have direct internet access; it communicates with the phone over BLE.

Stop search in the Settings App is driven by a `settingsStorage` listener in `app-side/index.js`
instead of a direct message request, which avoids blocking the settings UI. Favourites are
bidirectionally synced between the device (`LocalStorage`) and phone (`settingsStorage`).
Theme (`darkMode`), refresh-interval (`refreshInterval`) and transport-type (`transportTypes`)
preferences also live in `settingsStorage` and are picked up by the device app via
`GET_FAVORITES`. Changing `transportTypes` makes the side service drop its caches, re-fetch the
routes of every favourite (`routesRefreshRequest`) and update both `Routes` and `RoutesSummary`,
so stops saved earlier pick up newly enabled types without being re-added.

## API endpoints used

All requests use `POST` against the **transport-by.app** internal API:

| Method | URL | Description |
|--------|-----|-------------|
| `POST` | `https://transport-by.app/api/Search` | Search stops by text |
| `POST` | `https://transport-by.app/api/GetStopRouts` | Get routes for a stop |
| `POST` | `https://transport-by.app/api/GetScoreboard` | Get live arrival predictions |

> **Note:** These endpoints are reverse-engineered from the public web app.  
> The API response can be JSON or NDJSON—`app-side/index.js` handles both formats.
> If an endpoint changes shape, update `normalizeArrivals()` or the relevant
> handler in `app-side/index.js`.

## App-side message methods (watch ↔ phone)

| Method | Params | Returns |
|--------|--------|---------|
| `GET_ARRIVALS` | `{ stopId, lang }` | `{ stopId, arrivals: [{ route, minutes, direction, type }] }` |
| `SEARCH_STOPS` | `{ query, lang }` | `{ stops: Stop[] }` |
| `GET_FAVORITES` | — | `{ favorites: Stop[], refreshInterval: number, analyticsEnabled: boolean, transportTypes: number[] }` |
| `SAVE_FAVORITES` | `{ favorites: Stop[] }` | `{ ok: true }` |
| `SEND_ANALYTICS` | `{ payload }` | `{ ok: true }` — relays a GA4 Measurement Protocol payload to `/mp/collect` |

## Analytics (Google Analytics 4)

Anonymous usage stats are sent to the GA4 property `G-B72992K91T` through the Measurement Protocol.
The watch has no internet access on real devices, so events are relayed to `app-side/index.js`
(method `SEND_ANALYTICS`), which POSTs them to `/mp/collect`. Users can opt out via
«Анонимная статистика» in the phone Settings.

**Every page must call `setupPageAnalytics(this.request, 'screen_name')` as the first thing in
`onInit`/`build`.** Zeus bundles `utils/analytics.js` into every page separately, and Zepp OS
destroys the previous page as soon as a new one is pushed — so a bridge injected on the home page
does not exist on any other screen, and those events would never leave the watch.
`setupPageAnalytics` injects the page's own bridge, remembers the screen (all later events from
that page carry `screen_name`) and fires the `screen_view`.

| `screen_name` | Surface | Events |
|---------------|---------|--------|
| `home` | watch – `page/home/index.js` | `screen_view` |
| `arrivals` | watch – `page/arrivals/index.js` | `screen_view` (+ `stop_id`, `stop_name`), `arrivals_viewed` (+ `arrivals_count`) |
| `add_stop` | watch – `page/add-stop/index.js` | `screen_view`, `search` (+ `search_term`, `search_city`, `results_count`), `stop_added` |
| `settings_stops` | phone – `setting/index.js` | `screen_view` (+ `favorites_count`), `search` (+ `search_term`, `results_count`), `stop_added`, `stop_removed`, `stop_reordered` (+ `direction`), `route_details_toggled` (+ `expanded`) |
| `settings_prefs` | phone – `setting/index.js` | `screen_view`, `setting_changed` (+ `setting`: `theme` / `analytics` / `refresh_interval` / `transport_types`, `setting_value`) |
| — | — | `app_first_open`, `app_launch`, `stop_removed`, `donate_qr_open` (watch) |

The phone Settings App has no bridge to the app-side service, so `utils/analytics-settings.js` queues
events into `settingsStorage` under `analyticsEvents` (`{ id, events }`); `app-side/index.js` relays the
batch to GA4 and stores the handled id in `analyticsEventsHandled`, so a service restart never sends
the same batch twice. Phone events reuse the watch's `client_id` (`analyticsClientId`) and device user
properties — one installation counts as one GA4 user. Until the watch app has reported once, a
phone-side id (`analyticsClientIdPhone`) is used.

Sending details:

- `app_first_open` fires once per install (LocalStorage flag); `app_launch` fires **once per app
  process** — the marker lives on the app's `globalData` (`getApp()._options.globalData`), because
  returning from another screen re-runs the home page's `build()` and must not look like a launch.
- Events are queued and flushed with a 1.5 s debounce; each page flushes the queue in `onDestroy`
  while its own bridge is still alive, and events that could not be handed over to a transport stay
  queued for a later flush of the same page. Settings App events are written to `settingsStorage`
  immediately (one write per action) and relayed by the app-side service.
- GA4 rejects the reserved names `first_open` / `session_start` over the Measurement Protocol, which
  is why `app_first_open` / `app_launch` are used instead.

### Which device is it running on?

The device rides along with the launch/screen events instead of being repeated on every event:

| Param | Where it appears | Value |
|-------|------------------|-------|
| `watch_model` | `app_first_open`, `app_launch` (+ payload user properties) | `Amazfit Bip 6`, `Amazfit Balance 2`, `Amazfit T-Rex 3`, `Amazfit T-Rex 3 Pro`, `Amazfit Active 2`, `Amazfit Bip Max` |
| `phone_model` | Settings App `screen_view` | parsed from the webview user agent (e.g. `SM-S911B`, `iPhone`) |
| `phone_platform` | Settings App `screen_view` | `Android 14`, `iOS 17.0`, `Windows`, `macOS` |
| `phone_ua` | Settings App `screen_view` | raw user agent (100 chars, for debugging the parsing) |

The watch model is resolved from `deviceSource` through the `DEVICE_MODELS` table in
`utils/analytics.js`, which mirrors the `targets` table in `app.json` — the OS-reported `deviceName` is
not always present and the screen size is ambiguous (480×480 is shared by three models). When
`deviceName` is missing, `device_name` (the existing user-scoped dimension) falls back to the same
mapped value. **Add new devices to `DEVICE_MODELS` together with the `app.json` target.**

To use them in GA4: Admin → Custom definitions → register `watch_model` (User scope — it then works
for every event of a user; Event scope also works, because the value is sent on the launch events
too), `phone_model` and `phone_platform` (Event scope), `phone_ua` (optional, Event scope).

## Transport type colours

| Type | Transport | Colour |
|------|-----------|--------|
| 0 | Bus | Green `#00c853` |
| 1 | Trolleybus | Blue `#2196f3` |
| 2 | Tram | Red `#f44336` |
| 3 | Minibus | Orange `#ff9800` *(hidden by default)* |
| 4 | Metro | Purple `#9c27b0` |

## Key modules

### `app-side/index.js` – Companion service

- **`searchStops(query, lang)`** – searches stops via `POST /api/Search`, then enriches each result with route data via `POST /api/GetStopRouts` (all transport types; the `RoutesSummary` lines follow the types enabled in the phone settings). Builds a compact `RoutesSummary` list per stop.
- **`getArrivals(stopId, lang)`** – fetches live arrivals via `POST /api/GetScoreboard` for the enabled transport types, normalises the response (handles both JSON and NDJSON formats).
- **`normalizeArrivals(raw, stopId)`** – normalises quote characters, sorts by minutes, drops arrivals > 60 min. Filtering by transport type happens on the watch.
- **`refreshFavoritesRoutes()`** – re-fetches route details for every favourite and updates `Routes` + `RoutesSummary`; triggered by the `routesRefreshRequest` key when the transport-type selection changes.
- Settings Storage listener – intercepts `searchRequest`, `routeSummaryRequest` and `transportTypes` / `routesRefreshRequest` key changes from the Settings App, writes results back to `searchResults` / `favorites` and drops the in-memory caches.

### `page/home/index.js` – Home (favourite stops)

- Renders a scrollable list of favourite stop cards with route-type colour badges.
- Swipe-to-delete: swiping a card left reveals a red 🗑 delete area. Tapping the background resets all revealed cards.
- Empty state with app icon when no favourites exist; a **+ добавить** button is always visible.
- On `build()`, syncs favourites, the refresh interval and the transport-type selection from the phone (`GET_FAVORITES`) and merges with local storage, then pushes local state back (`SAVE_FAVORITES`).

### `page/arrivals/index.js` – Arrivals board

- Displays live arrivals for a selected stop: route number, direction, and minutes until arrival.
- Colour-coded by transport type; arrivals whose type is disabled in the phone settings are filtered out.
- Auto-refreshes at the configured interval (default 30 s, set in phone Settings) with an `Обновлено` timestamp footer.
- Keeps the screen on (1 hour bright time + disables palm/drop-wrist sleep).

### `page/add-stop/index.js` – Add stop (watch)

- Opens an on-device keyboard for entering a stop name.
- Sends `SEARCH_STOPS` to the companion and displays results with route summaries.
- Each result has an add button to save to favourites.

### `setting/index.js` – Settings App (phone)

- Search UI with text input; search runs automatically from 2 characters via `settingsStorage`.
- Displays search results with stop name, address, and route summaries; add with **+**, clear with **✕**. Already-added stops show ✓.
- Favourites list: colour-coded route badges, ⓘ expandable route details, ▲/▼ reordering and **✕** removal with a confirmation dialog.
- ⚙ settings view: dark/light theme toggle, refresh-interval selector (15 s – 5 min) and per-transport-type toggles (bus, trolleybus, tram, minibus, metro) with a **Все** shortcut. At least one type always stays enabled.

### `utils/transport-types.js` – Transport types

- Shared type model: `TRANSPORT_TYPES`, `ALL_TRANSPORT_TYPES`, `DEFAULT_TRANSPORT_TYPES` (everything but minibus), Russian labels and colour maps for the watch and the Settings App.
- `normalizeTransportTypes()` sanitises a stored selection; `isTransportTypeEnabled()` and `filterRouteItems()` implement the route-badge filtering used by the watch pages and the phone settings.

### `utils/analytics.js` – GA4 Measurement Protocol client

- `setupPageAnalytics(requestFn, screenName, params)` – one-call page setup: injects the page's
  own bridge to the app-side service, remembers `screen_name` for all following events and fires
  the `screen_view`. Must be called from every page (see [Analytics](#analytics-google-analytics-4)).
- `initAnalytics()` – fires `app_first_open` (once per install) and `app_launch` (once per app
  process) with `watch_model`; called from the home page, which is the app entry point.
- `track(name, params)` / `screenView(name, params)` – queue events; the current screen is added to
  every event automatically so reports can be broken down by `screen_name`. `flush()` sends the
  queue immediately (used in each page's `onDestroy`).
- Opt-out flag is cached and refreshed by `refreshAnalyticsEnabled()` after Settings sync; a
  missing/broken transport never breaks the app.

### `utils/analytics-settings.js` – GA4 client for the phone Settings App

- `initSettingsAnalytics(props.settingsStorage)` – binds the storage; called on every Settings App
  `build()`.
- `settingsScreenView(name, params)` – logs `screen_view` once per view switch (the page re-renders on
  every storage change), `trackSettingsEvent(name, params)` – logs an action.
- Events are written to `settingsStorage.analyticsEvents` as `{ id, events }` batches and relayed to
  GA4 by `app-side/index.js`; the current screen is added to every event as `screen_name`.
- Respects the «Анонимная статистика» toggle: nothing is queued while it is off (so turning the
  switch off is intentionally not reported).

### `utils/constants.js` – Layout & design tokens

- Screen dimensions and safe-area calculations via `getSafeBottomDims()` for round screens.
- Colour palette, font sizes, and spacing constants.
- Storage key names.

### `utils/preloader.js` – Black full-screen loading state (smooth transitions)

- `deferRender(render, options?)` paints a plain black full-screen loading state (just the centered word «Загрузка» — no icon, no animation) so Zepp OS's ~300 ms page-transition animation has almost nothing to composite, then runs `render` once the animation has settled. Building the full widget tree inside `build()` runs on the same JS/UI thread as the animation and is what makes heavy screens (favourites list, cached arrivals board) stutter on entry. Images/animated spinners for loading were tried but removed — a plain dark screen renders most reliably.
- The real content is created after the preloader, so it lands on top; the preloader is torn down in the same synchronous tick, batching the swap into a single repaint (no flash).
- Returns a handle with `cancel()` — call it from the page's `onDestroy` so a fast back-navigation never fires `render` on a destroyed page.
- `TRANSITION_MS` (default `350`) is the wait before rendering; raise it if content still pops in mid-animation on slower devices.
- Used by `page/home` (favourites list) and `page/arrivals` (cache-hit first paint).
- `page/arrivals` and `page/add-stop` also show a plain centered «Загрузка» while their network request is in flight.

### `utils/timing.js` – Keep loading visible a minimum time

- `minHoldMs(startedAtMs, minMs = MIN_LOAD_MS)` returns a promise that resolves only after `MIN_LOAD_MS` (default `600`) has elapsed since the loading screen appeared. If the request already took longer, it resolves immediately. Used by `page/arrivals` (non-silent fetch) and `page/add-stop` (search) so a fast response can't make the «Загрузка» indicator flash for a few ms.

## Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview on device
npm run preview
```

The project uses [`@zeppos/zeus-cli`](https://github.com/zepp-health/zeus-cli) for building
and deploying. Version bumps follow [standard-version](https://github.com/conventional-changelog/standard-version).

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) ≥ 16
- [Zeus CLI](https://docs.zepp.com/docs/guides/quick-start/environment/)
  (`npm install -g @zeppos/zeus-cli`)
- Zepp app on your phone, paired with a supported Amazfit device (see table above)
- Developer Mode enabled on the watch

### Install & run

```bash
cd zepp-os-transport-by-app
npm install
zeus dev          # compile & push to simulator / device
```

### Building a `.zab` installer

```bash
zeus build
```

The signed `.zab` file appears in `dist/`. Transfer it via the Zepp app.

## Usage

### On the watch

1. Open **Остановка** from the app list.
2. Tap **+ добавить** to search for a stop directly from the watch.
3. Tap a saved stop to see live arrivals (auto-refresh at the configured interval).
4. Swipe a stop card left and tap the 🗑 area to remove it.

### In the Zepp phone app (Settings)

1. Open the Zepp app → Mini Programs → Остановка → Settings.
2. Type a stop name in the search field (search runs automatically from 2 characters).
3. Tap **+** on a result to save it as a favourite; tap **✕** to clear the search.
4. Manage favourites below: reorder with ▲/▼, tap ⓘ to expand route details, remove with **✕** (a confirmation dialog appears).
5. Tap **⚙** to open settings: toggle dark theme and choose the refresh interval (15 s, 30 s, 1 min, 2 min, 5 min).

## Customisation

| File | What to change |
|------|----------------|
| `app-side/index.js` | `API_BASE`, HTTP request logic, response normalisation |
| `utils/constants.js` | colours, screen sizes, safe-area offsets |
| `app.json` | `appId` (need a real Zepp developer ID for publishing), `i18n` / `defaultLanguage` (currently `ru-RU` + `en-US`, English as the default) |

## Language

The app ships two interface languages, **Russian** and **English**, and can pick one
automatically:

1. **Explicit choice** — Settings → Language → *Auto / Русский / English* (stored in
   `settingsStorage.language`; `auto` means "detect it").
2. **Phone locale** — in `auto` mode the Settings App reads `navigator.language`
   (`ru-RU`, `en-GB`, …) and stores it as `settingsStorage.languageAuto`. This is the
   closest available stand-in for the account language: Zepp OS exposes no country or
   account-region API.
3. **Watch system language** — used when the phone has not reported anything yet
   (`hmSetting.getLanguage()`; `4` = ru-RU and `18` = uk-UA map to Russian).
4. **Fallback** — `ru` when nothing can be determined, English for any other locale we
   do not ship.

The watch reads the resolved locale on every page build (`utils/language.js` →
`initWatchI18n()`), so changing the language in the phone settings applies the next time
a page is opened.

### Adding a string or a language

All texts live in `utils/i18n.js` (`DICT.ru` / `DICT.en`) and are read through `t('key')`
with `{placeholder}` interpolation. Add the key to **every** dictionary and use it instead
of a literal. To add a language, extend `DICT`, add the tag to `LOCALES`, map it in
`localeFromTag` / `localeFromLanguageCode`, and add the locale to `i18n` in `app.json`.

`@zos/i18n` + `.po` files are intentionally not used: `getText()` resolves the locale from
the system only and cannot honour the user's explicit choice.

### What is not translated

Stop names have no reliable alternative: the transport-by.app API returns Russian names
and addresses regardless of the `lang` parameter (verified — `lang=en`, `language=en`,
`locale=en-US` and `culture=en` all return the same `StopName` values), so both locales
show the local Belarusian stop names, as transit apps usually do.

For the App Store, `defaultLanguage` is `en-US`, so the store preview images and listing
text must be in English; the Russian listing is provided through the `ru-RU` locale.

## Adding more devices

Device targets are defined under `targets` in `app.json`. To add a device, extend its
`platforms` array (deviceSource IDs) and create a target with the correct `designWidth`.
See the supported-devices table above for the current targets.

## License

MIT – feel free to fork and adapt.

<p align="center">
I’ll be glad to have your support. Every donation goes towards developing the projects and maintaining the infrastructure 💙
</p>
<p align="center">
  <a href="https://boosty.to/rodevich/donate">
    <img src="https://github.com/user-attachments/assets/a15bd2c0-ed6b-4140-9480-dfb70a0b5f1a" alt="Donate">
  </a>
</p>
