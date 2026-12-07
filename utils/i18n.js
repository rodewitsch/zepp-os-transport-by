// ===========================================================
// Internationalization (ru / en)
//
// Pure module: no @zos imports, so it is safe to import from the
// watch pages, the phone Settings App and any shared utility.
//
// Why not @zos/i18n + .po files? `getText()` picks the locale from
// the *system* language and cannot be overridden, but the app lets
// the user choose the language explicitly in the phone settings.
// A plain dictionary keeps one source of truth for all three sides
// (watch, Settings App, errors relayed from the app-side service).
//
// Zeus bundles utils/* into every page separately, so the module
// state (currentLocale) is PER PAGE — every page must call
// `setLocale()` (watch: utils/language.js `initWatchI18n()`) before
// it builds any text.
// ===========================================================

/** Locales shipped with the app. */
export const LOCALES = ['ru', 'en']

/** Fallback when the language cannot be determined at all. */
export const DEFAULT_LOCALE = 'ru'

/**
 * Primary language subtags that map to Russian. Ukrainian and Belarusian
 * readers of a Belarusian transit app are served better by Russian than by
 * English (the API returns Russian names either way).
 */
const RU_SUBTAGS = ['ru', 'uk', 'be']

// ── Watch language codes ──
// `hmSetting.getLanguage()` returns an index into the Zepp OS language table
// (see docs.zepp.com/docs/reference/related-resources/language-list/).
const WATCH_LANG_RU = 4 // ru-RU
const WATCH_LANG_UK = 18 // uk-UA
const WATCH_LANG_MAX = 33 // hi-IN — the highest index in the current table

/** @type {{ [locale: string]: { [key: string]: string } }} */
const DICT = {
  ru: {
    // ── Generic / watch ──
    loading: 'Загрузка',
    updated: 'Обновлено: {time}',
    err_load: '⚠ Ошибка загрузки',
    err_retry: 'Повторите попытку',
    err_stop_data: 'Ошибка данных остановки. Добавьте остановку снова.',
    err_no_data: 'Не удалось получить данные. Попробуйте снова.',
    err_connection: 'Подключение не удалось. Попробуйте снова.',
    err_service: 'Ошибка сервиса. Попробуйте снова.',
    err_query_required: 'Не указан поисковый запрос',
    err_stop_required: 'Не указана остановка',

    // ── Home ──
    no_favorites: 'Нет избранных остановок',
    add_stop: '+ добавить',
    unknown_stop: 'Неизвестная остановка',

    // ── Arrivals ──
    no_stop_selected: 'Остановка не выбрана',
    no_arrivals: 'Нет ближайших рейсов',
    no_arrivals_hint: 'Возможно, рейсы сейчас не ходят',
    via_this_stop: 'через эту остановку',
    now: 'Сейчас',
    minutes_short: '{n} мин',

    // ── Add stop ──
    search_placeholder: 'Введите название остановки',
    search_too_short: 'Введите как минимум 2 символа',
    search_no_results: 'Остановки не найдены',
    keyboard_unavailable: 'Клавиатура недоступна',
    donate_title: 'Поддержите проект',
    donate_hint: 'Отсканируйте QR-код',

    // ── Transport types ──
    type_bus: 'Автобус',
    type_trolleybus: 'Троллейбус',
    type_tram: 'Трамвай',
    type_minibus: 'Маршрутка',
    type_metro: 'Метро',

    // ── Settings App (phone) ──
    settings_title: 'Настройки',
    back: '< Назад',
    dark_theme: 'Тёмная тема',
    on: 'Вкл',
    off: 'Выкл',
    analytics_title: 'Анонимная статистика',
    analytics_desc:
      'Обезличенные данные об использовании (устройство, язык, регион, частота открытий) отправляются в Google Analytics. Личные данные не передаются.',
    refresh_title: 'Обновление данных',
    opt_15s: '15 сек',
    opt_30s: '30 сек',
    opt_1m: '1 мин',
    opt_2m: '2 мин',
    opt_5m: '5 мин',
    language_title: 'Язык',
    language_hint: 'Язык интерфейса приложения — на часах и в этих настройках.',
    language_auto: 'Авто',
    language_name_ru: 'Русский',
    language_name_en: 'English',
    language_detected: 'Определено: {tag}',
    language_no_tag: 'Определено: не удалось',
    transport_types_title: 'Типы транспорта',
    all: 'Все',
    transport_types_desc:
      'Маршруты каких типов показывать на часах. Скрытые типы не попадают ни в прибытия, ни в бейджи остановок.',
    transport_types_warning:
      'Нельзя скрыть все типы — хотя бы один должен остаться включённым.',
    search_loading: 'Загрузка результатов...',
    favorites_title: 'Избранные ({n})',
    favorites_empty: 'Нет избранных остановок. Используйте поиск выше.',
    no_route_data: 'Нет данных о маршрутах',
    delete_title: 'Удалить остановку?',
    delete_body: '«{name}» будет удалена из избранных.',
    cancel: 'Отмена',
    delete: 'Удалить',
    logs_title: 'Логи (диагностика)',
    logs_show: 'Показать',
    logs_hide: 'Скрыть',
    logs_empty: 'Логов пока нет',
    logs_clear: 'Очистить',
  },

  en: {
    // ── Generic / watch ──
    loading: 'Loading',
    updated: 'Updated: {time}',
    err_load: '⚠ Loading error',
    err_retry: 'Please try again',
    err_stop_data: 'Stop data error. Add the stop again.',
    err_no_data: 'Could not load the data. Please try again.',
    err_connection: 'Connection failed. Please try again.',
    err_service: 'Service error. Please try again.',
    err_query_required: 'Search query is missing',
    err_stop_required: 'Stop is missing',

    // ── Home ──
    no_favorites: 'No favourite stops',
    add_stop: '+ add',
    unknown_stop: 'Unknown stop',

    // ── Arrivals ──
    no_stop_selected: 'No stop selected',
    no_arrivals: 'No buses coming',
    no_arrivals_hint: 'Service may not run now',
    via_this_stop: 'via this stop',
    now: 'Now',
    minutes_short: '{n} min',

    // ── Add stop ──
    search_placeholder: 'Enter stop name',
    search_too_short: 'Type at least 2 characters',
    search_no_results: 'No stops found',
    keyboard_unavailable: 'Keyboard unavailable',
    donate_title: 'Support the project',
    donate_hint: 'Scan the QR code',

    // ── Transport types ──
    type_bus: 'Bus',
    type_trolleybus: 'Trolleybus',
    type_tram: 'Tram',
    type_minibus: 'Minibus',
    type_metro: 'Metro',

    // ── Settings App (phone) ──
    settings_title: 'Settings',
    back: '< Back',
    dark_theme: 'Dark theme',
    on: 'On',
    off: 'Off',
    analytics_title: 'Anonymous statistics',
    analytics_desc:
      'Anonymised usage data (device, language, region, how often the app is opened) is sent to Google Analytics. No personal data is transferred.',
    refresh_title: 'Data refresh',
    opt_15s: '15 s',
    opt_30s: '30 s',
    opt_1m: '1 min',
    opt_2m: '2 min',
    opt_5m: '5 min',
    language_title: 'Language',
    language_hint: 'Language of the app interface on the watch and in these settings.',
    language_auto: 'Auto',
    language_name_ru: 'Русский',
    language_name_en: 'English',
    language_detected: 'Detected: {tag}',
    language_no_tag: 'Detected: unknown',
    transport_types_title: 'Transport types',
    all: 'All',
    transport_types_desc:
      'Which route types are shown on the watch. Hidden types appear neither in arrivals nor in stop badges.',
    transport_types_warning: 'All types cannot be hidden — keep at least one enabled.',
    search_loading: 'Loading results...',
    favorites_title: 'Favourites ({n})',
    favorites_empty: 'No favourite stops. Use the search above.',
    no_route_data: 'No route data',
    delete_title: 'Delete stop?',
    delete_body: '“{name}” will be removed from favourites.',
    cancel: 'Cancel',
    delete: 'Delete',
    logs_title: 'Logs (diagnostics)',
    logs_show: 'Show',
    logs_hide: 'Hide',
    logs_empty: 'No log entries yet',
    logs_clear: 'Clear',
  },
}

/** Currently active locale (per page/module instance). */
let currentLocale = DEFAULT_LOCALE

/**
 * Normalize a locale value to one of LOCALES.
 * @param {any} value
 * @returns {string | null} normalized locale, or null when not shipped
 */
export function normalizeLocale(value) {
  if (value == null) return null
  const v = String(value).trim().toLowerCase()
  const primary = v.split(/[-_]/)[0]
  return LOCALES.indexOf(primary) !== -1 ? primary : null
}

/**
 * Map a locale tag (e.g. `navigator.language` → 'ru-RU', 'de-DE') to a shipped
 * locale. Languages we do not ship fall back to English, which is the app's
 * international default; `null` means "no usable tag, caller decides".
 * @param {any} tag
 * @returns {string | null}
 */
export function localeFromTag(tag) {
  if (tag == null) return null
  const v = String(tag).trim().toLowerCase()
  if (!v) return null
  const primary = v.split(/[-_]/)[0]
  if (RU_SUBTAGS.indexOf(primary) !== -1) return 'ru'
  if (LOCALES.indexOf(primary) !== -1) return primary
  return 'en'
}

/**
 * Map the numeric language index returned by the watch
 * (`hmSetting.getLanguage()`) to a shipped locale.
 * @param {any} code
 * @returns {string | null} null when the code is missing or out of range
 */
export function localeFromLanguageCode(code) {
  const n = Number(code)
  if (!isFinite(n) || n < 0 || n > WATCH_LANG_MAX) return null
  if (n === WATCH_LANG_RU || n === WATCH_LANG_UK) return 'ru'
  return 'en'
}

/**
 * Set the active locale. Unknown values fall back to DEFAULT_LOCALE.
 * @param {any} locale
 * @returns {string} the active locale
 */
export function setLocale(locale) {
  currentLocale = normalizeLocale(locale) || DEFAULT_LOCALE
  return currentLocale
}

/**
 * @returns {string} the active locale
 */
export function getLocale() {
  return currentLocale
}

/**
 * Translate a key using the active locale, interpolating `{param}` placeholders.
 * Missing keys fall back to the default locale, then to the key itself.
 * @param {string} key
 * @param {{ [name: string]: any }} [params]
 * @returns {string}
 */
export function t(key, params) {
  const dict = DICT[currentLocale] || DICT[DEFAULT_LOCALE]
  let value = dict[key]
  if (value == null) value = DICT[DEFAULT_LOCALE][key]
  if (value == null) return key
  if (!params) return value
  return value.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] != null ? String(params[name]) : match
  )
}

/**
 * Localize an error code relayed by the app-side service.
 * Unknown/missing codes fall back to a generic service error.
 * @param {any} code
 * @returns {string}
 */
export function serviceError(code) {
  switch (code) {
    case 'query_required':
      return t('err_query_required')
    case 'stop_required':
      return t('err_stop_required')
    case 'no_data':
      return t('err_no_data')
    case 'stop_data':
      return t('err_stop_data')
    case 'connection':
      return t('err_connection')
    default:
      return t('err_service')
  }
}
