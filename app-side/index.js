import { BaseSideService } from '@zeppos/zml/base-side'

// ===========================================================
// Transport BY – App-Side Service (companion on phone)
//
// This service runs on the paired phone and makes HTTP
// requests to the transport-by.app API. Results are
// forwarded to the device app via the message bridge.
//
// API reverse-engineered from the web app at
// https://transport-by.app/maps
//
// Known endpoint patterns:
//   POST https://transport-by.app/api/Search
//   POST https://transport-by.app/api/GetScoreboard
// ===========================================================

const API_BASE = 'https://transport-by.app/api'
const DEFAULT_LANG = 'ru'

// ── Transport types ──
// Mirrors utils/transport-types.js: the side service is bundled separately
// from device code, so the two lists are duplicated on purpose.
const ALL_TRANSPORT_TYPES = [0, 1, 2, 3, 4]
const DEFAULT_TRANSPORT_TYPES = [0, 1, 2, 4]

/**
 * Transport types the user enabled in the phone Settings App.
 * Falls back to the historic default (everything but minibus) when unset.
 * @returns {number[]}
 */
function readEnabledTransportTypes() {
  try {
    const raw = settings.settingsStorage.getItem('transportTypes')
    if (!raw) return DEFAULT_TRANSPORT_TYPES.slice()
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (!Array.isArray(parsed)) return DEFAULT_TRANSPORT_TYPES.slice()
    const requested = parsed.map(Number)
    const types = ALL_TRANSPORT_TYPES.filter((t) => requested.indexOf(t) !== -1)
    return types.length > 0 ? types : DEFAULT_TRANSPORT_TYPES.slice()
  } catch (_e) {
    return DEFAULT_TRANSPORT_TYPES.slice()
  }
}

/**
 * Safe read of a settingsStorage value (the Settings App writes plain strings).
 * @param {string} key
 * @returns {string} '' when unset or unreadable
 */
function readSetting(key) {
  try {
    const raw = settings.settingsStorage.getItem(key)
    return raw == null ? '' : String(raw)
  } catch (_e) {
    return ''
  }
}

/**
 * Built-in relay (DigitalOcean Functions: namespace ZeppTransportBy).
 * transport-by.app answers NDJSON and Zepp's side-service `fetch()` refuses to
 * hand it back, so every request goes through this converter.
 */
const RELAY_URL =
  'https://faas-fra1-afec6ce7.doserverless.co/api/v1/web/fn-6d0ac1ce-3192-4f24-a647-0fd06c1d8dd1/transport-relay/relay'

/**
 * Locale tag of the phone hosting this side service (the Zepp app). Used as a
 * fallback when the Settings App has not stored one yet — Zepp OS exposes no
 * account/country API, so the phone locale is the closest proxy.
 * @returns {string} '' when the runtime does not expose navigator
 */
function detectPhoneLocaleTag() {
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      return String(navigator.language)
    }
  } catch (_e) {
    // no navigator in this runtime
  }
  return ''
}

// ── Google Analytics 4 (Measurement Protocol) ──
// The device app has no network access on real watches, so analytics
// payloads built on the watch are relayed here and POSTed to GA4.
const GA_MEASUREMENT_ID = 'G-B72992K91T'
const GA_API_SECRET = 'zbK1rzJtTye8LN8m_PtQ7Q'
const GA_COLLECT_URL =
  'https://www.google-analytics.com/mp/collect' +
  '?measurement_id=' + encodeURIComponent(GA_MEASUREMENT_ID) +
  '&api_secret=' + encodeURIComponent(GA_API_SECRET)

/**
 * Fire-and-forget POST of a GA4 Measurement Protocol payload.
 * Best-effort: analytics must never break the app.
 * @param {any} payload
 */
function sendAnalytics(payload) {
  try {
    fetch({
      url: GA_COLLECT_URL,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {})
  } catch (_e) { }
}

// ── Settings App → GA4 ──
// The Settings App runs on the phone but has no bridge to this service, so it
// queues events in settingsStorage (see utils/analytics-settings.js) and we
// relay them here. Phone events reuse the watch's client_id and device
// user properties, so one installation counts as one GA4 user.
const SETTINGS_EVENTS_KEY = 'analyticsEvents'
const SETTINGS_EVENTS_HANDLED_KEY = 'analyticsEventsHandled'
const WATCH_CLIENT_ID_KEY = 'analyticsClientId'
const PHONE_CLIENT_ID_KEY = 'analyticsClientIdPhone'

let watchClientId = ''
let watchUserProperties = null

/**
 * Whether anonymous stats are enabled (Settings App toggle, on by default).
 * @returns {boolean}
 */
function isAnalyticsEnabled() {
  try {
    return settings.settingsStorage.getItem('analyticsEnabled') !== 'false'
  } catch (_e) {
    return true
  }
}

/**
 * Remember the watch's GA4 identity from a device payload so Settings App
 * events are attributed to the same user and carry the device context.
 * @param {any} payload
 */
function rememberWatchIdentity(payload) {
  try {
    if (payload.client_id && payload.client_id !== watchClientId) {
      watchClientId = payload.client_id
      settings.settingsStorage.setItem(WATCH_CLIENT_ID_KEY, watchClientId)
    }
    if (payload.user_properties) watchUserProperties = payload.user_properties
  } catch (_e) { }
}

/**
 * Client id for phone-side events: the watch's, when it is known, otherwise a
 * stable phone-side id (used only until the watch app has reported once).
 * @returns {string}
 */
function readPhoneClientId() {
  if (watchClientId) return watchClientId
  try {
    let cid = settings.settingsStorage.getItem(PHONE_CLIENT_ID_KEY)
    if (!cid) {
      cid = 'p.' + Date.now().toString(36) + '.' + Math.random().toString(36).slice(2, 10)
      settings.settingsStorage.setItem(PHONE_CLIENT_ID_KEY, cid)
    }
    return cid
  } catch (_e) {
    return 'p.' + Date.now().toString(36)
  }
}

/**
 * Relay a batch of Settings App events to GA4. Batches are idempotent: the
 * handled id is stored, so a service restart never sends the same batch twice.
 */
function flushSettingsAnalytics() {
  let raw = ''
  try {
    raw = settings.settingsStorage.getItem(SETTINGS_EVENTS_KEY) || ''
  } catch (_e) {
    return
  }
  if (!raw) return

  let batch = null
  try {
    batch = JSON.parse(raw)
  } catch (_e) {
    return
  }
  if (!batch || !batch.id || !Array.isArray(batch.events) || batch.events.length === 0) return

  try {
    if (settings.settingsStorage.getItem(SETTINGS_EVENTS_HANDLED_KEY) === batch.id) return
    settings.settingsStorage.setItem(SETTINGS_EVENTS_HANDLED_KEY, batch.id)
  } catch (_e) { }

  if (!isAnalyticsEnabled()) return

  sendAnalytics({
    client_id: readPhoneClientId(),
    user_properties: watchUserProperties || {},
    events: batch.events,
  })
}

// ── Performance helpers ──
// App-side service runs while the phone is connected, so in-memory
// caches here absorb duplicate/back-to-back requests from the watch.
const REQUEST_TIMEOUT_MS = 15000
const ARRIVALS_TTL_MS = 10000 // scoreboard data is fresh enough for ~10s
const SEARCH_TTL_MS = 30000 // repeated identical searches hit the cache
const ROUTE_FETCH_LIMIT = 10 // fetch route details only for first N hits
const ROUTE_CONCURRENCY = 4 // parallel GetStopRouts requests

// ── Retries ──
// The API answers 503 under bursts (one search fires up to 10 route lookups),
// so a couple of short retries keep the watch from showing a load error.
const FETCH_RETRIES = 2
const RETRY_DELAY_MS = 500

// ── On-device diagnostics ──
// Neither the watch nor the phone Settings App has a readable console, so the
// service keeps a short rolling log in settingsStorage. The Settings App shows
// it under Settings → «Логи». debugLog() must never throw.
const DEBUG_LOG_KEY = 'debugLog'
const DEBUG_LOG_MAX = 40

/** Endpoints whose response shape was already written to the log. */
const loggedBodies = new Set()

/** @param {number} n @returns {string} */
function debugPad(n) {
  return n < 10 ? '0' + n : String(n)
}

/**
 * Append one line to the rolling diagnostic log (newest first).
 * @param {string} message
 */
function debugLog(message) {
  try {
    const now = new Date()
    const stamp =
      debugPad(now.getHours()) + ':' + debugPad(now.getMinutes()) + ':' + debugPad(now.getSeconds())
    let list = []
    try {
      const raw = settings.settingsStorage.getItem(DEBUG_LOG_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      if (Array.isArray(parsed)) list = parsed
    } catch (_e) {
      list = []
    }
    list.unshift(stamp + ' ' + message)
    if (list.length > DEBUG_LOG_MAX) list.length = DEBUG_LOG_MAX
    settings.settingsStorage.setItem(DEBUG_LOG_KEY, JSON.stringify(list))
  } catch (_e) {
    // diagnostics must never break the service
  }
}

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** @type {Map<string, { ts: number, data: any }>} */
const arrivalsCache = new Map()
/** @type {Map<string, { ts: number, stops: any[] }>} */
const searchCache = new Map()
/** @type {Map<string, { items: any[] }>} */
const routesCache = new Map()

/**
 * Race a promise against a timeout. The underlying request keeps running
 * in the background, but the caller fails fast instead of hanging.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @returns {Promise<T>}
 */
function withTimeout(promise, ms) {
  let timer = null
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Request timed out after ${ms}ms`)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * Compact a stop for the bridge: strip full route objects down to the
 * few fields the watch/Settings UI actually need. Cuts payload size a lot.
 * @param {any} stop
 * @returns {any}
 */
function compactStopForBridge(stop) {
  if (!stop) return stop
  const out = Object.assign({}, stop)
  if (Array.isArray(stop.Routes)) {
    const seen = new Set()
    const routes = []
    for (const item of stop.Routes) {
      const r = item && item.result ? item.result : item
      if (!r || !r.Number) continue
      const num = String(r.Number)
      if (seen.has(num)) continue
      seen.add(num)
      routes.push({
        Number: r.Number,
        Type: r.Type != null ? r.Type : 0,
        FinishStopName: r.FinishStopName || '',
      })
    }
    out.Routes = routes
  }
  return out
}

/**
 * Fetch and compact routes for a stop. Cached forever in memory —
 * route sets change rarely, and this avoids refetching on every search.
 *
 * All transport types are fetched and cached; the destination summary
 * (`parts`) is derived per call from the types the user enabled, so
 * changing the selection needs no cache invalidation.
 * @param {string} stopId
 * @returns {Promise<{ items: any[], parts: string[] }>}
 */
async function getStopRoutesCached(stopId) {
  const sid = String(stopId)
  let hit = routesCache.get(sid)

  if (!hit) {
    const routesRaw = await postWithFallback(`${API_BASE}/GetStopRouts`, {
      StopId: sid,
      Types: ALL_TRANSPORT_TYPES,
    })

    // Single-route stops come back as one bare JSON object (the endpoint is
    // NDJSON, so JSON.parse() succeeds on a one-line body) — normalise first.
    const allItems = toArray(routesRaw)
    const seen = new Set()
    const items = []
    for (const item of allItems) {
      const r = item && item.result ? item.result : item
      if (!r || !r.Number) continue
      const num = String(r.Number)
      if (seen.has(num)) continue
      seen.add(num)
      items.push({
        Number: r.Number,
        Type: r.Type != null ? r.Type : 0,
        FinishStopName: r.FinishStopName || '',
      })
    }

    hit = { items }
    routesCache.set(sid, hit)
  }

  const enabled = readEnabledTransportTypes()
  const parts = []
  for (const r of hit.items) {
    if (enabled.indexOf(Number(r.Type) || 0) === -1) continue
    if (r.FinishStopName) parts.push(r.Number + '→' + r.FinishStopName)
  }

  return { items: hit.items, parts }
}

function isJSON(data) {
  try {
    JSON.parse(data);
    return true;
  } catch (e) {
    return false;
  }
}

function ndjsonToJson(ndjsonString) {
  // Split the input by newlines and filter out empty lines
  const lines = ndjsonString.trim().split('\n').filter(line => line.trim());

  // Parse each line as JSON and collect in an array
  const jsonArray = lines.map(line => {
    try {
      return JSON.parse(line);
    } catch (error) {
      console.error('Error parsing line:', line);
      return null;
    }
  }).filter(item => item !== null);

  return jsonArray;
}

/**
 * The transport API answers NDJSON, so a one-item response is a bare JSON
 * object (fetchJson parses it as JSON, not as an array). Turn such a value
 * into an array so `.map()`/`.length` work again.
 * @param {any} value
 * @returns {any[]}
 */
function toArray(value) {
  if (Array.isArray(value)) return value
  if (value == null) return []
  if (typeof value === 'string') {
    const s = value.trim()
    if (!s) return []
    try {
      return toArray(JSON.parse(s))
    } catch (_e) {
      return ndjsonToJson(s)
    }
  }
  return [value]
}


/**
 * Turn whatever the runtime produced (raw text or an already parsed value)
 * into a usable body. NDJSON text becomes an array of objects.
 * @param {any} raw
 * @returns {any}
 */
function parseResponseBody(raw) {
  if (typeof raw !== 'string') return raw
  try {
    const s = raw.trim()
    if (!s) return ''
    if (isJSON(s)) return JSON.parse(s)
    if (s.charAt(0) === '{' || s.charAt(0) === '[') {
      // NDJSON: one JSON document per line.
      const parsed = ndjsonToJson(s)
      return parsed.length === 1 ? parsed[0] : parsed
    }
  } catch (_e) {
    // fall through and hand back the raw text
  }
  return raw
}

/**
 * The Zepp side-service `fetch()` rejects when it cannot JSON-parse the body
 * (the transport API answers NDJSON). The rejection usually carries the raw
 * payload as `data` — parse that instead of failing the whole request.
 * @param {any} err
 * @returns {any} parsed body, or undefined when nothing usable is attached
 */
function recoverBodyFromError(err) {
  if (err == null) return undefined
  if (typeof err === 'string') {
    const parsed = parseResponseBody(err)
    return parsed === err ? undefined : parsed
  }
  const candidates = [err.data, err.body, err.responseText, err.text]
  if (err.response && typeof err.response === 'object') {
    candidates.push(err.response.body, err.response.data)
  }
  for (const candidate of candidates) {
    if (candidate == null) continue
    if (typeof candidate === 'object') return candidate
    if (typeof candidate === 'string' && candidate.trim()) {
      const parsed = parseResponseBody(candidate)
      if (parsed !== candidate) return parsed
    }
  }
  return undefined
}

async function fetchOnce(url, options = {}) {
  const req = {
    url,
    method: options.method || 'GET',
  }

  if (options.headers) {
    req.headers = options.headers
  }

  if (options.body != null && req.method !== 'GET') {
    req.body = options.body
  }

  const response = await withTimeout(fetch(req), REQUEST_TIMEOUT_MS)
  const status = response.status || response.statusCode || 200

  // Depending on the model the runtime hands back the parsed body or a raw
  // string (`res.body`); only fall back to text() when neither is present.
  let raw = null
  try {
    if (response && response.body !== undefined && response.body !== null) {
      raw = response.body
    }
  } catch (_e) {
    raw = null
  }
  if (raw === null || raw === undefined) {
    try {
      raw = await response.text()
    } catch (_e) {
      raw = ''
    }
  }

  const body = parseResponseBody(raw)

  // Log once per endpoint whether the runtime handed us text or a parsed body.
  try {
    const endpoint = String(url).replace(API_BASE, '')
    if (!loggedBodies.has(endpoint)) {
      loggedBodies.add(endpoint)
      debugLog('BODY ' + endpoint + ' ' + (typeof raw === 'string' ? 'text' : 'json'))
    }
  } catch (_e) { }
  return { status, body }
}

/**
 * Fetch and parse a JSON/NDJSON response, retrying transient failures
 * (network errors, 429 and 5xx) before giving up. Every failure is written to
 * the diagnostic log so the phone Settings App can show what actually broke.
 */
async function fetchJson(url, options = {}) {
  const endpoint = String(url).replace(API_BASE, '')
  let lastError = null

  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt++) {
    if (attempt > 0) {
      debugLog('RETRY ' + attempt + '/' + FETCH_RETRIES + ' ' + endpoint)
      await delay(RETRY_DELAY_MS * attempt)
    }

    let result
    try {
      result = await fetchOnce(url, options)
    } catch (e) {
      // The runtime can reject because it failed to JSON-parse the NDJSON body.
      // It normally attaches the raw payload (`data`), so salvage it.
      const recovered = recoverBodyFromError(e)
      if (recovered !== undefined) {
        debugLog('RECOVER ' + endpoint + ' (runtime could not parse NDJSON)')
        return recovered
      }
      // Timeout or fetch() rejection (status 0 / network failure).
      const msg = e && e.message ? e.message : String(e)
      try {
        const shape =
          e && typeof e === 'object'
            ? Object.keys(e).slice(0, 8).join(',') || '(no keys)'
            : typeof e
        debugLog('ERRKEYS ' + endpoint + ' [' + shape + '] ' + String(msg).slice(0, 80))
      } catch (_e) { }
      lastError = new Error(msg)
      debugLog('FAIL ' + endpoint + ' ' + msg)
      continue
    }

    const status = result.status
    if (status !== 0 && status < 400) return result.body

    const snippet =
      typeof result.body === 'string' && result.body ? result.body.slice(0, 120) : 'HTTP ' + status
    const errMsg = `HTTP ${status}: ${snippet}`
    lastError = new Error(errMsg)
    debugLog('FAIL ' + endpoint + ' ' + errMsg)

    // Only transient problems are worth retrying.
    const retryable = status === 0 || status === 429 || status >= 500
    if (!retryable) break
  }

  throw lastError || new Error('Request failed')
}

async function postWithFallback(url, payload) {
  const body = JSON.stringify(payload)
  const endpoint = String(url).replace(API_BASE + '/', '')

  // Every request goes through the relay: it converts the API's NDJSON into a
  // normal JSON array, which the Zepp runtime can hand back to us at all.
  try {
    const relayed = await fetchJson(RELAY_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: endpoint, payload }),
    })
    const items = relayed && Array.isArray(relayed.items) ? relayed.items : []
    if (items.length > 0) return items.length === 1 ? items[0] : items
  } catch (e) {
    debugLog('RELAY FAIL ' + endpoint + ' ' + (e && e.message ? e.message : String(e)))
  }

  // Direct call (works on runtime models that return the body as text).
  // IMPORTANT: the API answers NDJSON (several JSON objects, one per line),
  // which is NOT valid JSON. Zepp's `fetch()` auto-parses the response and
  // rejects with "Unexpected non-whitespace character after JSON".
  const browserHeaders = {
    Accept: 'text/plain, */*',
    Origin: 'https://transport-by.app',
    Referer: 'https://transport-by.app/maps',
    'Content-Type': 'text/plain;charset=UTF-8',
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  };

  return fetchJson(url, {
    method: 'POST',
    headers: browserHeaders,
    body,
  })
}

/**
 * Search for bus stops by name or address.
 * Route details are fetched in parallel (bounded concurrency) and only
 * for the first ROUTE_FETCH_LIMIT hits — the old sequential version took
 * seconds per result.
 */
async function searchStops(query, lang) {
  const cacheKey = `${lang || DEFAULT_LANG}:${query}`
  const cached = searchCache.get(cacheKey)
  const now = Date.now()
  if (cached && now - cached.ts < SEARCH_TTL_MS) return cached.stops

  const response = await postWithFallback(`${API_BASE}/Search`, {
    Text: query,
    BoundaryCircle: {
      Latitude: 53.706462,
      Longitude: 28.943481,
      Radius: 99999,
    },
    AdditionalParams: `layers=venue,address&lang=${lang || DEFAULT_LANG}`,
  })

  const stopsRaw = response != null && typeof response === 'object' ? response.Stops : null
  const processedStops = Array.isArray(stopsRaw) ? stopsRaw : [];

  // Default empty route data (keeps bridge payload small for long results)
  for (const stop of processedStops) {
    stop.RoutesSummary = []
    stop.Routes = []
  }

  // Fetch route details for the top hits only, in parallel
  const targets = processedStops.slice(0, ROUTE_FETCH_LIMIT)
  let cursor = 0
  const workerCount = Math.min(ROUTE_CONCURRENCY, targets.length)
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < targets.length) {
      const stop = targets[cursor++]
      try {
        const { items, parts } = await getStopRoutesCached(String(stop.StopId))
        stop.RoutesSummary = parts
        stop.Routes = items
      } catch (e) {
        const msg = e && e.message ? e.message : String(e)
        console.log('GetStopRouts failed for', stop.StopId, e)
        debugLog('ROUTES ' + stop.StopId + ': ' + msg)
        stop.RoutesSummary = []
        stop.Routes = []
      }
    }
  })
  await Promise.all(workers)

  searchCache.set(cacheKey, { ts: Date.now(), stops: processedStops })
  return processedStops;
}

/**
 * Get arrival predictions for a specific stop.
 * Short TTL cache absorbs duplicate refresh bursts from the watch.
 */
async function getArrivals(stopId, lang) {
  const sid = String(stopId)
  const types = readEnabledTransportTypes()
  // Cache per stop *and* selection: switching types must not replay data
  // fetched for the previous selection.
  const cacheKey = `${sid}:${types.join(',')}`
  const cached = arrivalsCache.get(cacheKey)
  const now = Date.now()
  if (cached && now - cached.ts < ARRIVALS_TTL_MS) return cached.data

  const newBody = await postWithFallback(`${API_BASE}/GetScoreboard`, {
    StopId: sid,
    Types: types,
  })

  const data = normalizeArrivals(newBody, sid)
  arrivalsCache.set(cacheKey, { ts: Date.now(), data })
  return data;
}

/**
 * Normalize the arrivals response into a stable schema:
 * { stopId, arrivals: [{ route, minutes, direction }] }
 */
function normalizeArrivals(raw, stopId) {
  if (!raw) return { stopId, arrivals: [] }

  function normalizeArrivalText(value) {
    if (value == null) return ''

    return String(value)
      // Normalize different quote marks to plain apostrophe for font/layout safety.
      .replace(/["“”„‟«»]/g, "'")
      // Collapse duplicate apostrophes: Карастояновой'' -> Карастояновой'
      .replace(/'{2,}/g, "'")
      .trim()
  }

  // A one-arrival board is a single JSON object, not an array — normalise it.
  // A raw string (NDJSON that bypassed fetchJson) is parsed too.
  const list = toArray(raw)

  const arrivals = []
  for (const entry of list) {
    // Boards may wrap each item in `result`; tolerate items without one.
    const r = entry && entry.result ? entry.result : entry
    if (!r) continue
    const infoM = Array.isArray(r.InfoM) ? r.InfoM : []
    if (infoM.length === 0 || infoM[0] == null) continue
    const route = normalizeArrivalText(r.Number)
    const minutes = Number(infoM[0])
    const direction = normalizeArrivalText(r.EndStop)
    if (!route || isNaN(minutes) || minutes >= 60) continue
    arrivals.push({ route, minutes, direction, type: r.Type })
  }

  arrivals.sort((a, b) => a.minutes - b.minutes)

  console.log(`Normalized arrivals for stopId=${stopId}:`, arrivals)
  return { stopId, arrivals }
}

/**
 * Re-fetch route details for every favourite stop and write the result back
 * to settingsStorage. Called when the enabled transport types change, so that
 * favourites saved before the change gain the newly enabled types (and lose
 * the disabled ones) without having to re-add the stop on the watch.
 */
async function refreshFavoritesRoutes() {
  let favs = []
  try {
    const raw = settings.settingsStorage.getItem('favorites')
    favs = raw ? JSON.parse(raw) : []
  } catch (_e) {
    favs = []
  }
  if (!Array.isArray(favs) || favs.length === 0) return

  let cursor = 0
  const workerCount = Math.min(ROUTE_CONCURRENCY, favs.length)
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < favs.length) {
      const fav = favs[cursor++]
      const stopId = fav && fav.StopId != null ? String(fav.StopId) : ''
      if (!stopId) continue
      try {
        const { items, parts } = await getStopRoutesCached(stopId)
        fav.Routes = items
        fav.RoutesSummary = parts
      } catch (e) {
        console.log('Favorite routes refresh failed for', stopId, e)
      }
    }
  })
  await Promise.all(workers)

  settings.settingsStorage.setItem('favorites', JSON.stringify(favs))
}

AppSideService(
  BaseSideService({
    onInit() {
      // Analytics identity kept across service restarts, plus any Settings App
      // batch that was queued while the service was not running.
      try {
        watchClientId = settings.settingsStorage.getItem(WATCH_CLIENT_ID_KEY) || ''
      } catch (_e) { }
      let appVersion = ''
      try {
        const v = sideService.appInfo.app.version
        appVersion = v && v.name ? v.name : String(v || '')
      } catch (_e) { }
      debugLog('BOOT side-service ' + appVersion)
      flushSettingsAnalytics()

      settings.settingsStorage.addListener('change', async ({ key, newValue }) => {
        // Settings App analytics batch (see utils/analytics-settings.js)
        if (key === SETTINGS_EVENTS_KEY && newValue) {
          flushSettingsAnalytics()
        }

        // Handle search requests from the Settings App
        if (key === 'searchRequest' && newValue) {
          try {
            const { query } = JSON.parse(newValue)
            const stops = await searchStops(query, 'ru')
            settings.settingsStorage.setItem('searchResults', JSON.stringify(stops))
          } catch (e) {
            console.log('Settings search error:', e)
            debugLog('ERR SEARCH-REQ: ' + (e && e.message ? e.message : String(e)))
            settings.settingsStorage.setItem('searchResults', JSON.stringify([]))
          } finally {
            settings.settingsStorage.setItem('searching', 'false')
          }
        }

        // Handle route summary requests from the Settings App
        if (key === 'routeSummaryRequest' && newValue) {
          try {
            const { stopId, favIndex } = JSON.parse(newValue)
            const { items, parts } = await getStopRoutesCached(String(stopId))

            // Update the favorite's routes + summary and re-save
            const raw = settings.settingsStorage.getItem('favorites')
            const favs = raw ? JSON.parse(raw) : []
            if (favs[favIndex]) {
              favs[favIndex].Routes = items
              favs[favIndex].RoutesSummary = parts
              settings.settingsStorage.setItem('favorites', JSON.stringify(favs))
            }
          } catch (e) {
            console.log('Route summary fetch error:', e)
            debugLog('ERR ROUTES-REQ: ' + (e && e.message ? e.message : String(e)))
          }
        }

        // Transport type selection changed: cached routes/arrivals were built
        // for the previous selection.
        if (key === 'transportTypes') {
          routesCache.clear()
          arrivalsCache.clear()
        }

        // The Settings App asks for a full route refresh of the favourites
        // (e.g. right after the user enabled a previously hidden type).
        if (key === 'routesRefreshRequest' && newValue) {
          try {
            await refreshFavoritesRoutes()
          } catch (e) {
            console.log('Favorites routes refresh error:', e)
          }
        }
      })
    },

    async onRequest(req, res) {
      try {
        if (req.method === 'SEARCH_STOPS') {
          const { query, lang } = req.params || {}
          if (!query) {
            return res(null, { errorCode: 'query_required', error: 'query is required', stops: [] })
          }
          const stops = await searchStops(query, lang)
          console.log(stops);
          res(null, { stops })

        } else if (req.method === 'GET_ARRIVALS') {
          const { stopId, lang } = req.params || {}
          if (!stopId) {
            return res(null, { errorCode: 'stop_required', error: 'stopId is required', arrivals: [] })
          }
          const data = await getArrivals(stopId, lang)
          res(null, data)

        } else if (req.method === 'GET_FAVORITES') {
          // Return favourites from settingsStorage (set by the Settings App).
          //
          // IMPORTANT: never answer with a plain empty list when the read
          // failed. The watch mirrors its own list back after a successful
          // sync, so a degraded answer (`favorites: []`) would delete the
          // stops stored on the phone. `favoritesOk` states that explicitly.
          let favorites = null
          try {
            const raw = settings.settingsStorage.getItem('favorites')
            const parsed = raw ? JSON.parse(raw) : []
            favorites = (Array.isArray(parsed) ? parsed : []).map((stop) => {
              try {
                return compactStopForBridge(stop)
              } catch (e) {
                // One malformed stop must not fail the whole sync.
                console.error('compactStopForBridge failed, sending raw stop:', e)
                return stop
              }
            })
          } catch (e) {
            console.error('GET_FAVORITES: cannot read favourites:', e)
          }

          const refreshInterval = parseInt(readSetting('refreshInterval') || '30', 10) || 30
          const aeRaw = readSetting('analyticsEnabled')
          const analyticsEnabled = aeRaw === '' ? true : aeRaw === 'true'
          // Interface language chosen on the phone (and the locale detected
          // from the phone itself) — the watch resolves the effective one.
          const language = readSetting('language') || 'auto'
          const languageAuto = readSetting('languageAuto') || detectPhoneLocaleTag()
          const favoritesOk = favorites !== null
          console.log(`GET_FAVORITES -> language=${language} languageAuto=${languageAuto} favorites=${favorites ? favorites.length : 0} ok=${favoritesOk}`)
          res(null, {
            favorites: favorites || [],
            favoritesOk,
            refreshInterval,
            analyticsEnabled,
            transportTypes: readEnabledTransportTypes(),
            language,
            languageAuto,
          })

        } else if (req.method === 'SAVE_FAVORITES') {
          // Device → settingsStorage sync (so Settings App sees device changes)
          const { favorites } = req.params || {}
          settings.settingsStorage.setItem('favorites', JSON.stringify(favorites || []))
          res(null, { ok: true })

        } else if (req.method === 'SEND_ANALYTICS') {
          // Device → GA4: the watch builds the payload, the side service POSTs it.
          const { payload } = req.params || {}
          if (payload && Array.isArray(payload.events) && payload.events.length > 0) {
            rememberWatchIdentity(payload)
            sendAnalytics(payload)
          }
          res(null, { ok: true })

        } else {
          console.error(`Unknown method: ${req.method}`)
          res(null, { errorCode: 'unknown_request', error: `Unknown method: ${req.method}` })
        }
      } catch (err) {
        // Diagnostics stay in the log; the watch localizes `errorCode` itself.
        const message = err && err.message ? err.message : String(err)
        console.error(`side:${req && req.method ? req.method : 'UNKNOWN'}: ${message}`)
        debugLog('ERR ' + (req && req.method ? req.method : 'UNKNOWN') + ': ' + message)
        res(null, { errorCode: 'service', error: message })
      }
    },
  })
)
