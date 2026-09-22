// ===========================================================
// Watch-side language resolution
//
// Watch-only module (reads LocalStorage), do NOT import it from the
// phone Settings App.
//
// Precedence:
//   1. explicit choice made in the phone Settings App ('ru' / 'en')
//   2. auto-detected phone locale, synced from the phone ('languageAuto')
//   3. the watch own system language (hmSetting.getLanguage())
//   4. DEFAULT_LOCALE ('ru') — only when nothing at all is available
//
// The phone is authoritative because it is the closest thing to the
// user's account region: Zepp OS exposes no country/account API.
// ===========================================================

import {
  DEFAULT_LOCALE,
  getLocale,
  localeFromLanguageCode,
  localeFromTag,
  normalizeLocale,
  setLocale,
} from './i18n'
import { loadSettings } from './storage'

/**
 * Read the watch system language index.
 * `hmSetting.getLanguage()` is the documented `@zos/settings getLanguage()`
 * exposed as a global; it is guarded because the simulator/older runtimes may
 * not provide it (same pattern as utils/analytics.js).
 * @returns {any} numeric language index or null
 */
export function readWatchLanguageCode() {
  try {
    if (typeof hmSetting !== 'undefined' && typeof hmSetting.getLanguage === 'function') {
      return hmSetting.getLanguage()
    }
  } catch (_e) {
    // fall through
  }
  return null
}

/**
 * Resolve the locale the watch UI should use.
 * @returns {string} 'ru' | 'en'
 */
export function resolveWatchLocale() {
  const s = loadSettings() || {}

  const explicit = normalizeLocale(s.language)
  if (explicit) return explicit

  const fromPhone = localeFromTag(s.languageAuto)
  if (fromPhone) return fromPhone

  return localeFromLanguageCode(readWatchLanguageCode()) || DEFAULT_LOCALE
}

/**
 * Resolve and activate the locale for the current page.
 * Call this FIRST in `build()`/`onInit()`, before any text is created:
 * Zeus bundles utils/* per page, so the active locale is page-scoped.
 * @returns {string} the active locale
 */
export function initWatchI18n() {
  return setLocale(resolveWatchLocale())
}

/**
 * Re-activate the locale if it changed (e.g. after syncing settings from the
 * phone). Returns true when the active locale changed.
 * @returns {boolean}
 */
export function refreshWatchI18n() {
  const previous = getLocale()
  return initWatchI18n() !== previous
}
