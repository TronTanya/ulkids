import {
  DEFAULT_CATEGORY_PREFS,
  type NotificationCategoryPrefs,
} from './feed'

const SEEN_KEY = 'ulybka.notifications.seen'
const PREFS_KEY = 'ulybka.notifications.prefs'
const SYSTEM_KEY = 'ulybka.notifications.system'
/** Legacy flag from the old single-message notifications. */
const LEGACY_READ_KEY = 'ulybka.notifications.read'
const MAX_SEEN = 300

/** `null` means nothing stored yet (first launch with the new feed). */
export function loadSeenIds(): string[] | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY)
    if (raw === null) {
      return localStorage.getItem(LEGACY_READ_KEY) === 'true' ? ['welcome'] : null
    }
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []
  } catch {
    return null
  }
}

export function saveSeenIds(ids: Iterable<string>): void {
  try {
    const list = [...ids].slice(-MAX_SEEN)
    localStorage.setItem(SEEN_KEY, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

export function loadCategoryPrefs(): NotificationCategoryPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return { ...DEFAULT_CATEGORY_PREFS }
    const parsed = JSON.parse(raw) as Partial<NotificationCategoryPrefs>
    const out = { ...DEFAULT_CATEGORY_PREFS }
    for (const key of Object.keys(out) as (keyof NotificationCategoryPrefs)[]) {
      if (typeof parsed[key] === 'boolean') out[key] = parsed[key]
    }
    return out
  } catch {
    return { ...DEFAULT_CATEGORY_PREFS }
  }
}

export function saveCategoryPrefs(prefs: NotificationCategoryPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    /* ignore */
  }
}

export function loadSystemEnabled(): boolean {
  try {
    return localStorage.getItem(SYSTEM_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveSystemEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SYSTEM_KEY, String(enabled))
  } catch {
    /* ignore */
  }
}

/** Browser support for system (phone) notifications. */
export function systemNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function systemPermission(): NotificationPermission | 'unsupported' {
  return systemNotificationsSupported() ? Notification.permission : 'unsupported'
}
