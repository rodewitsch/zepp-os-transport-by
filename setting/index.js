import {
  ALL_TRANSPORT_TYPES,
  DEFAULT_TRANSPORT_TYPES,
  TRANSPORT_TYPE_COLORS_CSS,
  filterRouteItems,
  normalizeTransportTypes,
  transportTypeLabel,
} from '../utils/transport-types'
import {
  DEFAULT_LOCALE,
  localeFromTag,
  normalizeLocale,
  setLocale,
  t,
} from '../utils/i18n'
import {
  initSettingsAnalytics,
  settingsScreenView,
  trackSettingsEvent,
} from '../utils/analytics-settings'

// Donation link (opens in the Zepp app's built-in browser)
const DONATE_URL = 'https://boosty.to/rodevich/donate'

/**
 * Locale tag reported by the phone (the Settings App runs in the Zepp app's
 * webview). Returns '' when navigator is unavailable.
 * @returns {string}
 */
function detectPhoneLocaleTag() {
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      return String(navigator.language)
    }
  } catch (_e) {
    // webview without navigator — fall through
  }
  return ''
}

// Route type → badge color (mirrors watch face)
const ROUTE_TYPE_COLORS = {
  0: '#00c853', // bus – green
  1: '#2196f3', // trolleybus – blue
  2: '#f44336', // tram – red
  3: '#ff9800', // minibus – orange
  4: '#9c27b0', // metro – purple
}

/**
 * Build route badge elements from a stop's Routes array.
 * Only the transport types enabled in the settings are rendered.
 * @param {any} stop
 * @param {any} colors
 * @param {boolean} isDark
 * @param {number[]} enabledTypes
 * @returns {any[]}
 */
function buildRouteBadges(stop, colors, isDark, enabledTypes) {
  const routes = filterRouteItems(stop.Routes, enabledTypes)
  if (routes.length === 0) return []

  return routes.slice(0, 7).map((route) => {
    const color = colors[route.type] || colors[0]
    return View(
      {
        style: {
          display: 'inline-block',
          background: color,
          color: isDark ? '#000' : '#fff',
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 'bold',
          padding: '2px 6px',
          marginRight: '4px',
          marginBottom: '4px',
          lineHeight: '1.4',
        },
      },
      [Text({}, route.num)]
    )
  })
}

AppSettingsPage({
  state: {
    searchQuery: '',
    searchResults: [],
    favorites: [],
    expandedStops: {},
    searching: false,
    initialized: false,
    currentView: 'stops',
    pendingDelete: null,
    darkMode: false,
    refreshInterval: 30,
    analyticsEnabled: true,
    transportTypes: DEFAULT_TRANSPORT_TYPES.slice(),
    /** @type {'auto' | 'ru' | 'en'} Language preference chosen by the user */
    language: 'auto',
    /** @type {string} Locale tag detected from the phone, shown next to "Auto" */
    languageDetected: '',
    /** @type {string[]} Rolling side-service log (newest first) for diagnostics */
    debugLog: [],
    logOpen: false,
  },

  build(props) {
    // Analytics: phone-side events go to settingsStorage and are relayed to
    // GA4 by the app-side service (see utils/analytics-settings.js).
    initSettingsAnalytics(props.settingsStorage)

    if (!this.state.initialized) {
      this.state.initialized = true
      props.settingsStorage.setItem('searchResults', JSON.stringify([]))
      props.settingsStorage.setItem('searching', 'false')
      props.settingsStorage.setItem('pendingDelete', '')
    }
    this.loadStorage(props)

    // Resolve the interface language before building any text.
    this.applyLanguage(props)

    if (this.state.currentView === 'settings') {
      settingsScreenView('settings_prefs')
      return this.buildSettingsView(props)
    }

    settingsScreenView('settings_stops', { favorites_count: this.state.favorites.length })

    const { settingsStorage } = props
    const isDark = this.state.darkMode
    const THEME = isDark
      ? { bg: '#1a1a2e', border: '#2a2a4a', text: '#e0e0e0', textSec: '#999', textMut: '#aaa', btnBg: '#2a2a4a', btnText: '#e0e0e0', accent: '#5a7aaa', inputBorder: '#333', surface: '#16213e' }
      : { bg: '#ffffff', border: '#ddd', text: '#1a1a1a', textSec: '#555', textMut: '#777', btnBg: '#e0e0e0', btnText: '#1a1a1a', accent: '#8899aa', inputBorder: '#ccc', surface: '#f0f0f0' }
    const BADGE_COLORS = isDark
      ? { 0: '#3d8b5e', 1: '#4a7a9e', 2: '#b55252', 3: '#c48a42', 4: '#7a4a8a' }
      : { 0: '#00c853', 1: '#2196f3', 2: '#f44336', 3: '#ff9800', 4: '#9c27b0' }

    // --- Search Results ---
    const resultsUI = this.state.searchResults.map((stop) => {
      const stopId = String(stop.StopId || '')
      const alreadyAdded = this.state.favorites.some((f) => String(f.StopId) === stopId)

      return View(
        {
          style: {
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            padding: '12px',
            borderBottom: '1px solid ' + THEME.border
          },
        },
        [
          View({ style: { display: 'flex', flexDirection: 'column', flex: 1, width: '100px' } }, [
            Text({ bold: true, style: { color: THEME.text } }, stop.StopName || ''),
            Text(
              { style: { fontSize: '12px', color: THEME.textSec } },
              stop.Address || ''
            ),
            (stop.RoutesSummary && stop.RoutesSummary.map
              ? stop.RoutesSummary.map((part) => Text({ style: { fontSize: '12px', color: THEME.textMut } }, part))
              : Text({ style: { fontSize: '12px', color: THEME.textMut, fontStyle: 'italic' } }, t('no_route_data'))
            )
          ]),
          alreadyAdded
            ? View({ style: { width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, [Text({ style: { color: '#00c853', fontSize: '18px', fontWeight: 'bold' } }, '✓')])
            : Button({
              label: '+',
              style: {
                background: THEME.btnBg,
                color: THEME.btnText,
                borderRadius: '4px',
                fontSize: '14px',
                padding: '4px 8px',
                minWidth: '28px',
                width: '28px',
                height: '28px',
                boxShadow: 'none',
              },
              onClick: () => {
                const favs = this.state.favorites.slice()
                // Store the raw API object — same shape the watch uses
                favs.push(stop)
                settingsStorage.setItem('favorites', JSON.stringify(favs))
                trackSettingsEvent('stop_added', {
                  stop_id: stopId,
                  stop_name: stop.StopName || '',
                })
              },
            }),
        ]
      )
    })

    // --- Favorites ---
    const favoritesUI = this.state.favorites.map((fav, idx) => {
      const isFirst = idx === 0
      const isLast = idx === this.state.favorites.length - 1
      const favCount = this.state.favorites.length
      const isOnly = favCount <= 1

      const btnMoveUp = isFirst || isOnly
        ? undefined
        : Button({
          label: '▲',
          style: {
            background: THEME.btnBg,
            color: THEME.btnText,
            borderRadius: '4px',
            fontSize: '12px',
            padding: '2px 6px',
            marginBottom: '2px',
            minWidth: '24px',
            width: '24px',
            boxShadow: 'none',
          },
          onClick: () => {
            const favs = this.state.favorites.slice()
              ;[favs[idx - 1], favs[idx]] = [favs[idx], favs[idx - 1]]
            settingsStorage.setItem('favorites', JSON.stringify(favs))
            trackSettingsEvent('stop_reordered', {
              stop_id: String(fav.StopId || ''),
              direction: 'up',
            })
          },
        })

      const btnMoveDown = isLast || isOnly
        ? undefined
        : Button({
          label: '▼',
          style: {
            background: THEME.btnBg,
            color: THEME.btnText,
            borderRadius: '4px',
            fontSize: '12px',
            padding: '2px 6px',
            marginTop: '4px',
            minWidth: '24px',
            width: '24px',
            boxShadow: 'none',
          },
          onClick: () => {
            const favs = this.state.favorites.slice()
              ;[favs[idx], favs[idx + 1]] = [favs[idx + 1], favs[idx]]
            settingsStorage.setItem('favorites', JSON.stringify(favs))
            trackSettingsEvent('stop_reordered', {
              stop_id: String(fav.StopId || ''),
              direction: 'down',
            })
          },
        })

      const isExpanded = this.state.expandedStops[idx] || false
      const btnInfo = View({
        style: {
          background: isExpanded ? THEME.btnBg : THEME.surface,
          borderRadius: '50%',
          width: '24px',
          height: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        },
        onClick: () => {
          const expanded = { ...this.state.expandedStops }
          expanded[idx] = !expanded[idx]
          this.state.expandedStops = expanded
          settingsStorage.setItem('expandedStops', JSON.stringify(expanded))

          trackSettingsEvent('route_details_toggled', {
            stop_id: String(fav.StopId || ''),
            expanded: !!expanded[idx],
          })

          if (expanded[idx] && (!Array.isArray(fav.RoutesSummary) || fav.RoutesSummary.length === 0)) {
            settingsStorage.setItem('routeSummaryRequest', JSON.stringify({
              stopId: fav.StopId,
              favIndex: idx,
            }))
          }
        },
      }, [Text({
        style: {
          color: isExpanded ? THEME.text : THEME.btnText,
          fontSize: '17px',
          fontWeight: '200',
          marginTop: '1px'
        },
      }, 'ⓘ')])

      return View(
        {
          style: {
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            padding: '12px',
            borderBottom: '1px solid ' + THEME.border,
          },
        },
        [
          View({
            style: {
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
            },
          }, [
            View({
              style: {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: '8px',
              },
            }, [btnMoveUp, btnMoveDown]),
            View({ style: { flex: 1, display: 'flex', flexDirection: 'column' } }, [
              Text({ bold: true, style: { color: THEME.text } }, fav.StopName || ''),
              Text(
                { style: { fontSize: '12px', color: THEME.textSec } },
                fav.Address || ''
              ),
              View({ style: { display: 'flex', flexWrap: 'wrap', marginTop: '4px', alignItems: 'center' } }, [
                ...buildRouteBadges(fav, BADGE_COLORS, isDark, this.state.transportTypes),
                btnInfo,
              ]),
            ]),
            Button({
              label: '✕',
              style: {
                background: THEME.btnBg,
                color: THEME.btnText,
                borderRadius: '4px',
                fontSize: '14px',
                padding: '4px 8px',
                minWidth: '28px',
                width: '28px',
                height: '28px',
                boxShadow: 'none',
              },
              onClick: () => {
                settingsStorage.setItem('pendingDelete', JSON.stringify({
                  stopId: String(fav.StopId || ''),
                  name: fav.StopName || t('unknown_stop'),
                }))
              },
            }),
          ]),
          isExpanded && Array.isArray(fav.RoutesSummary) && fav.RoutesSummary.length > 0
            ? View({
              style: {
                display: 'flex',
                flexDirection: 'column',
                marginTop: '8px',
                paddingLeft: '31px',
              },
            }, fav.RoutesSummary.map((part) =>
              Text({ style: { fontSize: '12px', color: THEME.textMut } }, part)
            ))
            : undefined,
        ]
      )
    })

    // --- Layout ---
    // Inject CSS to set body/html background for full-screen theme
    if (typeof document !== 'undefined') {
      const styleId = 'theme-bg-style'
      let el = document.getElementById(styleId)
      if (!el) {
        el = document.createElement('style')
        el.id = styleId
        document.head.appendChild(el)
      }
      el.textContent = 'html,body{background:' + THEME.bg + '!important;margin:0;padding:0}'
    }

    return Section({ style: { background: THEME.bg, color: THEME.text, padding: '12px 0', colorScheme: isDark ? 'dark' : 'light', minHeight: '100vh' } }, [
      // Search + Settings button in one row
      Section({ style: { background: THEME.bg } }, [
        View({
          style: {
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            margin: '0 10px 8px',
            gap: '6px',
          },
        }, [
          View({
            style: {
              position: 'relative',
              border: '1px solid ' + THEME.inputBorder,
              borderRadius: '8px',
              height: '36px',
              fontSize: '14px',
              flex: 1,
              overflow: 'hidden',
            }
          }, [TextInput({
            label: this.state.searchQuery || t('search_placeholder'),
            labelStyle: {
              padding: '8px 36px 8px 10px',
              display: 'flex',
              width: '100%',
              height: '5vh',
              color: THEME.text,
            },
            inputStyle: {
              color: THEME.text,
            },
            onChange: (val) => {
              // Keep in ephemeral state only — no settingsStorage write to avoid re-render
              this.state.searchQuery = val;
              const query = this.state.searchQuery || ''
              if (query.trim().length >= 2) {
                this.appendDebugLine(settingsStorage, 'SEARCH-REQ "' + query.trim().slice(0, 30) + '"')
                settingsStorage.setItem('searching', 'true')
                settingsStorage.setItem('searchResults', JSON.stringify([]))
                settingsStorage.setItem(
                  'searchRequest',
                  JSON.stringify({
                    query: query.trim(),
                    timestamp: Date.now(),
                  })
                )
              }
            },
          }),
          Button({
            label: '✕',
            style: {
              position: 'absolute',
              right: '6px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: THEME.btnBg,
              color: THEME.btnText,
              borderRadius: '4px',
              fontSize: '14px',
              padding: '4px 8px',
              minWidth: '28px',
              width: '28px',
              height: '28px',
              boxShadow: 'none',
            },
            onClick: () => {
              this.state.searchQuery = ''
              settingsStorage.setItem('searching', 'false')
              settingsStorage.setItem('searchResults', JSON.stringify([]))
            },
          })]),
          Button({
            label: '⚙',
            style: {
              background: THEME.btnBg,
              color: THEME.btnText,
              borderRadius: '8px',
              fontSize: '16px',
              padding: '0',
              minWidth: '36px',
              width: '36px',
              height: '36px',
              boxShadow: 'none',
            },
            onClick: () => {
              this.state.currentView = 'settings'
              settingsStorage.setItem('currentView', 'settings')
            },
          }),
          // Donate button — opens the donation link
          Link(
            { source: DONATE_URL },
            [
              View({
                style: {
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  background: THEME.btnBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                },
              }, [
                Text({
                  style: { color: THEME.btnText, fontSize: '14px' },
                }, '$'),
              ]),
            ],
          ),
        ]),
        this.state.searching
          ? Text(
            { style: { color: THEME.textSec, padding: '8px 0', fontStyle: 'italic' } },
            t('search_loading')
          )
          : resultsUI.length > 0
            ? View({}, resultsUI)
            : undefined,
      ]),

      // Favorites
      Section(
        {
          style: {
            marginTop: '20px',
            background: THEME.bg,
          }
        },
        [
          Text({ style: { marginBottom: '8px', fontSize: '20px', bold: true, textAlign: 'center', display: 'block', color: THEME.text } }, t('favorites_title', { n: this.state.favorites.length })),
          this.state.favorites.length > 0
            ? favoritesUI
            : Text(
              { style: { color: THEME.textSec, fontStyle: 'italic' } },
              t('favorites_empty')
            )]
      ),

      // Confirmation modal for deleting a favorite stop
      this.state.pendingDelete
        ? View({
          style: {
            position: 'fixed',
            top: '0',
            left: '0',
            right: '0',
            bottom: '0',
            background: 'rgba(0, 0, 0, 0.55)',
            zIndex: '999',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          },
        }, [
          View({
            style: {
              background: THEME.surface,
              border: '1px solid ' + THEME.border,
              borderRadius: '12px',
              padding: '20px',
              margin: '24px',
              width: '100%',
              maxWidth: '300px',
            },
          }, [
            Text(
              { bold: true, style: { fontSize: '16px', color: THEME.text, marginBottom: '8px', display: 'block' } },
              t('delete_title')
            ),
            Text(
              { style: { fontSize: '13px', color: THEME.textSec, marginBottom: '16px', display: 'block' } },
              t('delete_body', { name: this.state.pendingDelete.name })
            ),
            View({
              style: {
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: '8px',
              },
            }, [
              Button({
                label: t('cancel'),
                style: {
                  background: THEME.btnBg,
                  color: THEME.btnText,
                  borderRadius: '6px',
                  fontSize: '14px',
                  padding: '6px 14px',
                  boxShadow: 'none',
                },
                onClick: () => {
                  settingsStorage.setItem('pendingDelete', '')
                },
              }),
              Button({
                label: t('delete'),
                style: {
                  background: '#f44336',
                  color: '#fff',
                  borderRadius: '6px',
                  fontSize: '14px',
                  padding: '6px 14px',
                  boxShadow: 'none',
                },
                onClick: () => {
                  const stopId = String((this.state.pendingDelete && this.state.pendingDelete.stopId) || '')
                  const favs = this.state.favorites.slice()
                  const deleteIdx = favs.findIndex((f) => String(f.StopId) === stopId)
                  if (deleteIdx !== -1) {
                    favs.splice(deleteIdx, 1)
                    settingsStorage.setItem('favorites', JSON.stringify(favs))
                    trackSettingsEvent('stop_removed', {
                      stop_id: stopId,
                      stop_name: (this.state.pendingDelete && this.state.pendingDelete.name) || '',
                    })
                  }
                  settingsStorage.setItem('pendingDelete', '')
                },
              }),
            ]),
          ]),
        ])
        : undefined,
    ])
  },

  loadStorage(props) {
    const s = props.settingsStorage;
    const wasSearching = this.state.searching === true

    try {
      const f = s.getItem('favorites')
      this.state.favorites = f ? JSON.parse(f) : []
    } catch (e) {
      this.state.favorites = []
    }

    try {
      const pd = s.getItem('pendingDelete')
      this.state.pendingDelete = pd ? JSON.parse(pd) : null
    } catch (e) {
      this.state.pendingDelete = null
    }

    try {
      const r = s.getItem('searchResults')
      this.state.searchResults = r ? JSON.parse(r) : []
    } catch (e) {
      this.state.searchResults = []
    }

    this.state.searching = s.getItem('searching') === 'true'

    // The search itself is typed keystroke by keystroke, so log it once here —
    // when the app-side wrote the results back and `searching` flips off.
    if (wasSearching && !this.state.searching) {
      trackSettingsEvent('search', {
        search_term: (this.state.searchQuery || '').trim(),
        results_count: this.state.searchResults.length,
      })
    }

    try {
      const e = s.getItem('expandedStops')
      this.state.expandedStops = e ? JSON.parse(e) : {}
    } catch (_e) {
      this.state.expandedStops = {}
    }

    const dm = s.getItem('darkMode')
    // Light theme is the default; only switch to dark when explicitly set
    this.state.darkMode = dm === null ? false : dm === 'true'

    const ri = s.getItem('refreshInterval')
    this.state.refreshInterval = ri ? parseInt(ri, 10) || 30 : 30

    const ae = s.getItem('analyticsEnabled')
    // Analytics is enabled by default; disabled only when explicitly turned off
    this.state.analyticsEnabled = ae === null ? true : ae === 'true'

    // Transport types to display on the watch; minibus stays off by default
    this.state.transportTypes = normalizeTransportTypes(s.getItem('transportTypes'))

    // Side-service diagnostics: network errors and request outcomes.
    try {
      const dl = s.getItem('debugLog')
      const parsed = dl ? JSON.parse(dl) : []
      this.state.debugLog = Array.isArray(parsed) ? parsed.slice(0, 25) : []
    } catch (_e) {
      this.state.debugLog = []
    }
    this.state.logOpen = s.getItem('logOpen') === 'true'

    this.state.currentView = s.getItem('currentView') || 'stops'
  },

  /**
   * Resolve the Settings App interface language.
   *
   * Zepp OS exposes no account/region API, so "auto" means the locale reported
   * by the phone (navigator.language) — the closest available stand-in for the
   * user's account language. The detected tag is stored in settingsStorage so
   * the watch can follow the phone as well; an explicit ru/en choice always wins.
   * @param {any} props
   * @returns {string} the active locale
   */
  applyLanguage(props) {
    const { settingsStorage } = props
    const stored = settingsStorage.getItem('language')
    const preference = normalizeLocale(stored) || 'auto'
    this.state.language = preference

    const detectedTag = detectPhoneLocaleTag()
    const storedAuto = settingsStorage.getItem('languageAuto') || ''
    if (detectedTag && storedAuto !== detectedTag) {
      settingsStorage.setItem('languageAuto', detectedTag)
    }
    this.state.languageDetected = detectedTag || storedAuto || ''

    const auto = normalizeLocale(storedAuto) || localeFromTag(detectedTag)
    const locale = setLocale(preference === 'auto' ? (auto || DEFAULT_LOCALE) : preference)
    console.log(`[i18n] preference=${preference} detected=${detectedTag || '-'} stored=${storedAuto || '-'} -> ${locale}`)
    return locale
  },

  /**
   * Enable/disable a transport type and persist the selection.
   * @param {any} props
   * @param {number} type
   * @param {boolean} checked
   */
  toggleTransportType(props, type, checked) {
    const current = this.state.transportTypes.slice()
    const idx = current.indexOf(type)
    if (checked && idx === -1) {
      current.push(type)
    } else if (!checked && idx !== -1) {
      // Never leave the selection empty — nothing at all would be shown.
      if (current.length <= 1) return
      current.splice(idx, 1)
    } else {
      return
    }
    this.setTransportTypes(props, current)
  },

  /**
   * Store the transport-type selection and ask the phone service to refresh
   * the routes of the favourites, so already-saved stops pick up the newly
   * enabled types without being re-added on the watch.
   * @param {any} props
   * @param {number[]} next
   */
  setTransportTypes(props, next) {
    const { settingsStorage } = props
    const normalized = normalizeTransportTypes(next)
    const unchanged =
      normalized.length === this.state.transportTypes.length &&
      normalized.every((value, i) => value === this.state.transportTypes[i])
    if (unchanged) return

    this.state.transportTypes = normalized
    settingsStorage.setItem('transportTypes', JSON.stringify(normalized))
    settingsStorage.setItem(
      'routesRefreshRequest',
      JSON.stringify({ ts: Date.now(), types: normalized })
    )
    trackSettingsEvent('setting_changed', {
      setting: 'transport_types',
      setting_value: normalized.join(','),
    })
  },

  /**
   * Append a line to the shared diagnostic log (same key the app-side writes).
   * Lets us see that a request left the phone even when the service is dead.
   * @param {any} settingsStorage
   * @param {string} message
   */
  appendDebugLine(settingsStorage, message) {
    try {
      const now = new Date()
      const pad = (n) => (n < 10 ? '0' + n : String(n))
      const stamp = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
      let list = []
      try {
        const raw = settingsStorage.getItem('debugLog')
        const parsed = raw ? JSON.parse(raw) : []
        if (Array.isArray(parsed)) list = parsed
      } catch (_e) {
        list = []
      }
      list.unshift(stamp + ' phone ' + message)
      if (list.length > 40) list.length = 40
      settingsStorage.setItem('debugLog', JSON.stringify(list))
      this.state.debugLog = list.slice(0, 25)
    } catch (_e) {
      // diagnostics must never break the Settings App
    }
  },

  /**
   * Diagnostics block: the rolling log written by the side service (network
   * errors, HTTP statuses, retries) plus phone-side request markers.
   * Rendered on the main screen and in Settings so it is easy to reach.
   * @param {any} props
   * @param {any} THEME
   * @param {boolean} isDark
   * @returns {any}
   */
  buildLogSection(props, THEME, isDark) {
    const { settingsStorage } = props
    const muted = isDark ? '#999' : '#777'
    const logs = Array.isArray(this.state.debugLog) ? this.state.debugLog : []
    return View(
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          marginTop: '20px',
          padding: '12px',
          borderTop: '1px solid ' + THEME.border,
        },
      },
      [
        View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } }, [
          Text({ style: { color: THEME.text, fontSize: '15px' } }, t('logs_title')),
          View({ style: { display: 'flex', flexDirection: 'row', gap: '6px' } }, [
            View({
              style: { background: THEME.btnBg, borderRadius: '16px', padding: '6px 14px', cursor: 'pointer' },
              onClick: () => {
                this.state.logOpen = !this.state.logOpen
                settingsStorage.setItem('logOpen', this.state.logOpen ? 'true' : 'false')
              },
            }, [Text({ style: { color: THEME.btnText, fontSize: '13px' } }, this.state.logOpen ? t('logs_hide') : t('logs_show'))]),
            this.state.logOpen
              ? View({
                style: { background: THEME.btnBg, borderRadius: '16px', padding: '6px 14px', cursor: 'pointer' },
                onClick: () => {
                  settingsStorage.setItem('debugLog', JSON.stringify([]))
                  this.state.debugLog = []
                },
              }, [Text({ style: { color: THEME.btnText, fontSize: '13px' } }, t('logs_clear'))])
              : undefined,
          ]),
        ]),
        this.state.logOpen
          ? (logs.length > 0
            ? View(
              {
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  marginTop: '8px',
                  background: THEME.surface,
                  borderRadius: '8px',
                  padding: '8px',
                },
              },
              logs.map((line) =>
                Text(
                  {
                    style: {
                      fontSize: '11px',
                      color: muted,
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      display: 'block',
                    },
                  },
                  String(line)
                )
              )
            )
            : Text(
              { style: { color: muted, fontSize: '12px', fontStyle: 'italic', marginTop: '8px', display: 'block' } },
              t('logs_empty')
            ))
          : undefined,
      ]
    )
  },

  buildSettingsView(props) {
    const { settingsStorage } = props
    const isDark = this.state.darkMode

    const THEME = isDark
      ? { bg: '#1a1a2e', border: '#2a2a4a', text: '#e0e0e0', btnBg: '#2a2a4a', btnText: '#e0e0e0', accent: '#5a7aaa', surface: '#16213e' }
      : { bg: '#ffffff', border: '#ddd', text: '#1a1a1a', btnBg: '#e0e0e0', btnText: '#1a1a1a', accent: '#8899aa', surface: '#f0f0f0' }

    const REFRESH_OPTIONS = [
      { value: 15, label: t('opt_15s') },
      { value: 30, label: t('opt_30s') },
      { value: 60, label: t('opt_1m') },
      { value: 120, label: t('opt_2m') },
      { value: 300, label: t('opt_5m') },
    ]

    // 'auto' follows the phone/system language; the explicit choices always win
    const LANGUAGE_OPTIONS = [
      { value: 'auto', label: t('language_auto') },
      { value: 'ru', label: t('language_name_ru') },
      { value: 'en', label: t('language_name_en') },
    ]

    if (typeof document !== 'undefined') {
      const styleId = 'theme-bg-style'
      let el = document.getElementById(styleId)
      if (!el) {
        el = document.createElement('style')
        el.id = styleId
        document.head.appendChild(el)
      }
      el.textContent = 'html,body{background:' + THEME.bg + '!important;margin:0;padding:0}'
    }

    return Section({ style: { background: THEME.bg, color: THEME.text, padding: '16px 12px', minHeight: '100vh' } }, [
      // Back button + Title in one row
      View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', marginBottom: '16px' } }, [
        View({
          style: { background: THEME.btnBg, borderRadius: '20px', padding: '6px 12px', cursor: 'pointer', width: '80px' },
          onClick: () => { this.state.currentView = 'stops'; settingsStorage.setItem('currentView', 'stops') },
        }, [Text({ style: { color: THEME.btnText, fontSize: '14px' } }, t('back'))]),
        Text({ style: { fontSize: '20px', bold: true, color: THEME.text, flex: 1, textAlign: 'center' } }, t('settings_title')),
        View({ style: { width: '80px' } }),
      ]),

      // Theme toggle
      View({
        style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid ' + THEME.border },
      }, [
        Text({ style: { color: THEME.text, fontSize: '15px' } }, t('dark_theme')),
        View({
          style: { background: isDark ? THEME.accent : THEME.btnBg, borderRadius: '20px', padding: '6px 16px', cursor: 'pointer' },
          onClick: () => {
            this.state.darkMode = !this.state.darkMode
            settingsStorage.setItem('darkMode', this.state.darkMode ? 'true' : 'false')
            trackSettingsEvent('setting_changed', {
              setting: 'theme',
              setting_value: this.state.darkMode ? 'dark' : 'light',
            })
          },
        }, [Text({ style: { color: isDark ? '#fff' : '#000', fontSize: '14px' } }, isDark ? t('off') : t('on'))]),
      ]),

      // Analytics (Google Analytics) opt-out
      View({
        style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid ' + THEME.border },
      }, [
        View({ style: { display: 'flex', flexDirection: 'column', flex: 1, marginRight: '12px' } }, [
          Text({ style: { color: THEME.text, fontSize: '15px' } }, t('analytics_title')),
          Text(
            { style: { color: isDark ? '#999' : '#777', fontSize: '11px', marginTop: '4px' } },
            t('analytics_desc')
          ),
        ]),
        View({
          style: { background: this.state.analyticsEnabled ? THEME.accent : THEME.btnBg, borderRadius: '20px', padding: '6px 16px', cursor: 'pointer' },
          onClick: () => {
            this.state.analyticsEnabled = !this.state.analyticsEnabled
            settingsStorage.setItem('analyticsEnabled', this.state.analyticsEnabled ? 'true' : 'false')
            // Turning the flag off disables the queue itself, so only "on" arrives;
            // the opt-out is visible in the settingsStorage flag instead.
            trackSettingsEvent('setting_changed', {
              setting: 'analytics',
              setting_value: this.state.analyticsEnabled ? 'on' : 'off',
            })
          },
        }, [Text({ style: { color: this.state.analyticsEnabled ? '#fff' : '#000', fontSize: '14px' } }, this.state.analyticsEnabled ? t('off') : t('on'))]),
      ]),

      // Refresh interval
      View({ style: { display: 'flex', flexDirection: 'column', padding: '12px 0' } }, [
        Text({ style: { color: THEME.text, fontSize: '15px', marginBottom: '10px' } }, t('refresh_title')),
        View({ style: { display: 'flex', flexDirection: 'row', gap: '6px' } },
          REFRESH_OPTIONS.map((opt) =>
            View({
              style: { background: this.state.refreshInterval === opt.value ? THEME.accent : THEME.btnBg, borderRadius: '16px', padding: '8px 0', cursor: 'pointer', flex: 1, textAlign: 'center' },
              onClick: () => {
                this.state.refreshInterval = opt.value
                settingsStorage.setItem('refreshInterval', String(opt.value))
                trackSettingsEvent('setting_changed', {
                  setting: 'refresh_interval',
                  // Seconds. Named `setting_value`, not `value`: GA4 reserves
                  // `value` for monetary values.
                  setting_value: String(opt.value),
                })
              },
            }, [Text({ style: { color: this.state.refreshInterval === opt.value ? (isDark ? '#fff' : '#000') : THEME.btnText, fontSize: '13px', textAlign: 'center', display: 'block' } }, opt.label)])
          )
        ),
      ]),

      // Interface language (auto = follow the phone/system language)
      View({ style: { display: 'flex', flexDirection: 'column', padding: '12px 0', borderTop: '1px solid ' + THEME.border } }, [
        Text({ style: { color: THEME.text, fontSize: '15px' } }, t('language_title')),
        Text(
          { style: { color: isDark ? '#999' : '#777', fontSize: '11px', margin: '2px 0 8px 0', display: 'block' } },
          t('language_hint')
        ),
        View({ style: { display: 'flex', flexDirection: 'row', gap: '6px' } },
          LANGUAGE_OPTIONS.map((opt) =>
            View({
              style: { background: this.state.language === opt.value ? THEME.accent : THEME.btnBg, borderRadius: '16px', padding: '8px 0', cursor: 'pointer', flex: 1, textAlign: 'center' },
              onClick: () => {
                this.state.language = opt.value
                settingsStorage.setItem('language', opt.value)
                trackSettingsEvent('setting_changed', {
                  setting: 'language',
                  setting_value: opt.value,
                })
              },
            }, [Text({ style: { color: this.state.language === opt.value ? (isDark ? '#fff' : '#000') : THEME.btnText, fontSize: '13px', textAlign: 'center', display: 'block' } }, opt.label)])
          )
        ),
        // In "Auto" mode show what was detected — otherwise it is impossible to
        // tell why the app ends up in one language or the other.
        this.state.language === 'auto'
          ? Text(
            { style: { color: isDark ? '#999' : '#777', fontSize: '11px', marginTop: '6px', display: 'block' } },
            this.state.languageDetected
              ? t('language_detected', { tag: this.state.languageDetected })
              : t('language_no_tag')
          )
          : undefined,
      ]),

      // Transport types to display on the watch
      View({ style: { display: 'flex', flexDirection: 'column', padding: '12px 0', borderTop: '1px solid ' + THEME.border } }, [
        View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' } }, [
          Text({ style: { color: THEME.text, fontSize: '15px' } }, t('transport_types_title')),
          View({
            style: { background: THEME.btnBg, borderRadius: '16px', padding: '6px 14px', cursor: 'pointer' },
            onClick: () => this.setTransportTypes(props, ALL_TRANSPORT_TYPES.slice()),
          }, [Text({ style: { color: THEME.btnText, fontSize: '13px' } }, t('all'))]),
        ]),
        Text(
          { style: { color: isDark ? '#999' : '#777', fontSize: '11px', marginBottom: '4px', display: 'block' } },
          t('transport_types_desc')
        ),
        ALL_TRANSPORT_TYPES.map((type) => {
          const isOn = this.state.transportTypes.indexOf(type) !== -1
          return View({
            style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid ' + THEME.border, cursor: 'pointer' },
            onClick: () => this.toggleTransportType(props, type, !isOn),
          }, [
            View({ style: { display: 'flex', flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: '12px' } }, [
              View({ style: { width: '10px', height: '10px', borderRadius: '50%', background: TRANSPORT_TYPE_COLORS_CSS[type], marginRight: '8px' } }),
              Text({ style: { color: THEME.text, fontSize: '15px' } }, transportTypeLabel(type)),
            ]),
            // Hand-rolled switch: the native Toggle has no style/color props
            // and always renders in the system pink. Colours mirror the pills
            // in the "Обновление данных" section — accent when on, grey when off.
            View({
              style: {
                width: '44px',
                height: '24px',
                borderRadius: '12px',
                background: isOn ? THEME.accent : THEME.btnBg,
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: isOn ? 'flex-end' : 'flex-start',
                padding: '0 3px',
                boxSizing: 'border-box',
              },
            }, [
              View({ style: { width: '18px', height: '18px', borderRadius: '50%', background: '#ffffff' } }),
            ]),
          ])
        }),
        this.state.transportTypes.length <= 1
          ? Text(
            { style: { color: '#ff9800', fontSize: '11px', marginTop: '8px', display: 'block' } },
            t('transport_types_warning')
          )
          : undefined,
      ]),

      // Diagnostics: rolling log written by the app-side service (network
      // errors, HTTP statuses, retries).
      this.buildLogSection(props, THEME, isDark),
    ])
  },
})