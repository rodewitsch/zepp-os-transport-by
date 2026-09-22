import { LocalStorage } from '@zos/storage'
import { STORAGE_KEY_FAVORITES, STORAGE_KEY_SETTINGS } from './constants'
import { DEFAULT_TRANSPORT_TYPES, normalizeTransportTypes } from './transport-types'

const storage = new LocalStorage()

/**
 * @typedef {Object} Stop
 * @property {string} StopId
 * @property {string} StopName
 * @property {string} [City]
 * @property {string} [Address]
 * @property {any[]} [Routes]
 */

/**
 * Load saved favorite stops from local storage.
 * @returns {Array<Stop>} Array of favorite stop objects
 */
export function loadFavorites() {
  // @ts-ignore
  return (storage.getItem(STORAGE_KEY_FAVORITES, []));
}

/**
 * Shrink a stop's Routes to the few fields the UI actually renders
 * ({Number, Type, FinishStopName}). Keeps LocalStorage and bridge
 * payloads small, which speeds up every save/load round-trip.
 *
 * All transport types are kept (including minibus) — which types are
 * actually displayed is decided at render time from the user's
 * `transportTypes` selection, so toggling a type never requires
 * re-adding a stop.
 * @param {Stop} stop
 * @returns {Stop}
 */
function compactStop(stop) {
  if (!stop || !Array.isArray(stop.Routes) || stop.Routes.length === 0) {
    return stop ? Object.assign({}, stop) : stop
  }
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
  return Object.assign({}, stop, { Routes: routes })
}

/**
 * Save favorite stops to local storage.
 * @param {Array<Stop>} favorites
 */
export function saveFavorites(favorites) {
  storage.setItem(STORAGE_KEY_FAVORITES, (favorites || []).map(compactStop))
}

/**
 * Add a stop to favorites.
 * @param {Stop} stop - { StopId, StopName, City, Routes }
 * @returns {Array<Stop>} Updated favorites list
 */
export function addFavorite(stop) {
  const favorites = loadFavorites()
  const exists = favorites.some((f) => f.StopId === stop.StopId && f.StopName === stop.StopName)
  if (!exists) {
    favorites.push(compactStop(stop))
    saveFavorites(favorites)
  }
  return favorites
}

/**
 * Remove a stop from favorites by index.
 * @param {number} index
 * @returns {Array<Stop>} Updated favorites list
 */
export function removeFavorite(index) {
  const favorites = loadFavorites()
  favorites.splice(index, 1)
  saveFavorites(favorites)
  return favorites
}

/**
 * Load app settings.
 * @returns {{ language: string, languageAuto: string, darkMode: boolean, refreshInterval: number, transportTypes: number[] }} Settings object
 */
export function loadSettings() {
  // @ts-ignore
  const s = storage.getItem(STORAGE_KEY_SETTINGS, {
    language: 'auto',
    languageAuto: '',
    darkMode: true,
    refreshInterval: 30,
  }) || {};
  if (s.transportTypes == null) {
    s.transportTypes = DEFAULT_TRANSPORT_TYPES.slice()
  }
  return s
}

/**
 * Save app settings.
 * @param {{ language?: string, languageAuto?: string, darkMode?: boolean, refreshInterval?: number }} settings
 */
export function saveSettings(settings) {
  storage.setItem(STORAGE_KEY_SETTINGS, settings)
}

/**
 * Load refresh interval (seconds) from settings.
 * @returns {number}
 */
export function loadRefreshInterval() {
  const s = loadSettings()
  return s.refreshInterval || 30
}

/**
 * Save refresh interval (seconds) to settings.
 * @param {number} seconds
 */
export function saveRefreshInterval(seconds) {
  const s = loadSettings()
  s.refreshInterval = seconds
  saveSettings(s)
}

/**
 * Load analytics opt-in flag. Enabled by default.
 * @returns {boolean}
 */
export function loadAnalyticsEnabled() {
  const s = loadSettings()
  return s.analyticsEnabled !== false
}

/**
 * Save analytics opt-in flag.
 * @param {boolean} enabled
 */
export function saveAnalyticsEnabled(enabled) {
  const s = loadSettings()
  s.analyticsEnabled = !!enabled
  saveSettings(s)
}

/**
 * Load the transport types the user wants to see (set in the phone Settings App).
 * Falls back to DEFAULT_TRANSPORT_TYPES when unset or invalid.
 * @returns {number[]}
 */
export function loadTransportTypes() {
  return normalizeTransportTypes(loadSettings().transportTypes)
}

/**
 * Save the transport types the user wants to see.
 * @param {number[]} types
 */
export function saveTransportTypes(types) {
  const s = loadSettings()
  s.transportTypes = normalizeTransportTypes(types)
  saveSettings(s)
}

/**
 * Load the language preference chosen in the phone Settings App.
 * 'auto' means "follow the detected system/phone language".
 * @returns {'auto' | 'ru' | 'en'}
 */
export function loadLanguagePreference() {
  const s = loadSettings()
  const value = s.language
  return value === 'ru' || value === 'en' ? value : 'auto'
}

/**
 * Save the language preference and the locale auto-detected on the phone.
 * @param {'auto' | 'ru' | 'en'} preference
 * @param {string} [autoTag] - locale tag detected on the phone (e.g. 'ru-RU');
 *   omit to leave the stored value untouched
 */
export function saveLanguagePreference(preference, autoTag) {
  const s = loadSettings()
  s.language = preference === 'ru' || preference === 'en' ? preference : 'auto'
  if (autoTag !== undefined) {
    s.languageAuto = autoTag || ''
  }
  saveSettings(s)
}

// ── Arrivals snapshot cache ──
// Persists the last known arrivals per stop so the arrivals page can
// paint instantly (no spinner) and refresh silently afterwards.
const STORAGE_KEY_ARRIVALS_CACHE = 'transport_by_arrivals_cache'
const ARRIVALS_CACHE_MAX_STOPS = 8

/**
 * Persist a snapshot of arrivals for instant display next time.
 * @param {string} stopId
 * @param {Array<any>} arrivals
 * @param {number} updatedAt
 */
export function saveArrivalsCache(stopId, arrivals, updatedAt) {
  const sid = String(stopId)
  let cache = {}
  try {
    // @ts-ignore
    cache = storage.getItem(STORAGE_KEY_ARRIVALS_CACHE, {}) || {}
  } catch (_e) {
    cache = {}
  }

  cache[sid] = { arrivals, ts: updatedAt || Date.now() }

  // Keep only the most recently updated stops to bound storage size
  const keys = Object.keys(cache)
  if (keys.length > ARRIVALS_CACHE_MAX_STOPS) {
    keys.sort((a, b) => (cache[b].ts || 0) - (cache[a].ts || 0))
    const trimmed = {}
    for (let i = 0; i < ARRIVALS_CACHE_MAX_STOPS; i++) {
      trimmed[keys[i]] = cache[keys[i]]
    }
    cache = trimmed
  }

  try {
    storage.setItem(STORAGE_KEY_ARRIVALS_CACHE, cache)
  } catch (_e) { }
}

/**
 * Load a fresh arrivals snapshot for a stop.
 * @param {string} stopId
 * @param {number} maxAgeMs - maximum age of the snapshot (ms)
 * @returns {{ arrivals: any[], updatedAt: number } | null}
 */
export function loadArrivalsCache(stopId, maxAgeMs) {
  try {
    // @ts-ignore
    const cache = storage.getItem(STORAGE_KEY_ARRIVALS_CACHE, {}) || {}
    const entry = cache[String(stopId)]
    if (!entry || !Array.isArray(entry.arrivals)) return null
    if (Date.now() - (entry.ts || 0) > (maxAgeMs || 60000)) return null
    return { arrivals: entry.arrivals, updatedAt: entry.ts }
  } catch (_e) {
    return null
  }
}
