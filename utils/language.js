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
import { log as Logger } from '@zos/utils'

const logger = Logger.getLogger('i18n')

/**
 * Read the raw watch system language.
 * Uses the documented numeric index from `hmSetting.getLanguage()`
 * (`@zos/settings getLanguage()` exposed as a global) and falls back to
 * `hmSetting.getDeviceInfo().language`, which is the value the analytics module
 * already reports (it may be a locale tag on some runtimes).
 * @returns {any} number index, locale tag, or null when unavailable
 */
export function readWatchLanguage() {
  try {
    if (typeof hmSetting !== 'undefined' && typeof hmSetting.getLanguage === 'function') {
      const value = hmSetting.getLanguage()
      if (value != null) return value
    }
  } catch (_e) {
    // fall through to getDeviceInfo
  }

  try {
    if (typeof hmSetting !== 'undefined' && typeof hmSetting.getDeviceInfo === 'function') {
      const info = hmSetting.getDeviceInfo()
      if (info && info.language) return info.language
    }
  } catch (_e) {
    // nothing available
  }

  return null
}

/**
 * Map a raw watch language value to a shipped locale, accepting both the
 * numeric index and a locale tag ('en-US').
 * @param {any} value
 * @returns {string | null}
 */
export function localeFromWatchLanguage(value) {
  if (typeof value === 'string') return localeFromTag(value)
  return localeFromLanguageCode(value)
}

/**
 * Resolve the locale the watch UI should use.
 * @returns {string} 'ru' | 'en'
 */
export function resolveWatchLocale() {
  const s = loadSettings() || {}

  const explicit = normalizeLocale(s.language)
  if (explicit) {
    logger.log(`language: explicit choice '${explicit}'`)
    return explicit
  }

  const fromPhone = localeFromTag(s.languageAuto)
  if (fromPhone) {
    logger.log(`language: phone locale '${s.languageAuto}' -> ${fromPhone}`)
    return fromPhone
  }

  const watchValue = readWatchLanguage()
  const fromWatch = localeFromWatchLanguage(watchValue)
  if (fromWatch) {
    logger.log(`language: watch language ${JSON.stringify(watchValue)} -> ${fromWatch}`)
    return fromWatch
  }

  logger.log('language: nothing detected, falling back to ' + DEFAULT_LOCALE)
  return DEFAULT_LOCALE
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
