import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { GameState } from '../game/types'
import { MIG_HERO_SRC } from '../game/migMascot'
import { useFamily } from '../family/FamilyContext'
import {
  buildNotifications,
  type AppNotification,
  type NotificationAction,
  type NotificationCategory,
  type NotificationCategoryPrefs,
} from './feed'
import {
  loadCategoryPrefs,
  loadSeenIds,
  loadSystemEnabled,
  saveCategoryPrefs,
  saveSeenIds,
  saveSystemEnabled,
  systemNotificationsSupported,
  systemPermission,
} from './storage'

const TOAST_MS = 4500

export type NotificationsValue = {
  items: AppNotification[]
  unreadCount: number
  isUnread: (id: string) => boolean
  markAllRead: () => void
  centerOpen: boolean
  openCenter: () => void
  closeCenter: () => void
  activate: (item: AppNotification) => void
  prefs: NotificationCategoryPrefs
  setCategory: (category: NotificationCategory, enabled: boolean) => void
  systemSupported: boolean
  systemEnabled: boolean
  systemPermission: NotificationPermission | 'unsupported'
  setSystemEnabled: (enabled: boolean) => Promise<void>
  sendTest: () => void
  toast: AppNotification | null
  dismissToast: () => void
  now: number
}

const NotificationsContext = createContext<NotificationsValue | null>(null)

/** `null` outside the provider (isolated component tests). */
export function useNotifications(): NotificationsValue | null {
  return useContext(NotificationsContext)
}

function showSystemNotification(item: Pick<AppNotification, 'id' | 'title' | 'body'>) {
  if (!systemNotificationsSupported() || Notification.permission !== 'granted') return
  const options: NotificationOptions = { body: item.body, icon: MIG_HERO_SRC, tag: item.id }
  try {
    new Notification(item.title, options)
  } catch {
    // Mobile Chrome only allows notifications through a service worker.
    void navigator.serviceWorker?.getRegistration().then((reg) =>
      reg?.showNotification(item.title, options),
    )
  }
}

export function NotificationsProvider({
  state,
  onNavigate,
  children,
}: {
  state: GameState
  onNavigate: (action: NotificationAction) => void
  children: ReactNode
}) {
  const [prefs, setPrefs] = useState(loadCategoryPrefs)
  const [now, setNow] = useState(() => Date.now())
  const [centerOpen, setCenterOpen] = useState(false)
  const [toast, setToast] = useState<AppNotification | null>(null)
  const [systemEnabled, setSystemEnabledState] = useState(loadSystemEnabled)
  const [permission, setPermission] = useState(systemPermission)

  // Refresh time-based items (day keys, «5 мин назад») once a minute.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const familyItems = useFamily()?.notificationItems
  const items = useMemo(() => {
    const base = buildNotifications(state, prefs, Math.max(now, state.lastTickAt))
    const family = prefs.family ? (familyItems ?? []) : []
    if (family.length === 0) return base
    // Family news goes right after live alerts (pet / tasks), newest first.
    const live = base.filter((i) => i.kind === 'pet' || i.kind === 'task')
    const rest = base.filter((i) => i.kind !== 'pet' && i.kind !== 'task')
    const sorted = [...family].sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    return [...live, ...sorted, ...rest]
  }, [state, prefs, now, familyItems])

  const [seen, setSeen] = useState<Set<string>>(() => {
    const stored = loadSeenIds()
    return new Set(stored ?? [])
  })

  const updateSeen = useCallback((ids: Iterable<string>) => {
    setSeen((prev) => {
      const next = new Set(prev)
      let changed = false
      for (const id of ids) {
        if (!next.has(id)) {
          next.add(id)
          changed = true
        }
      }
      if (!changed) return prev
      saveSeenIds(next)
      return next
    })
  }, [])

  // Toasts / system notifications for items that appear while the app runs.
  const knownRef = useRef<Set<string> | null>(null)
  const systemRef = useRef(systemEnabled)
  systemRef.current = systemEnabled
  useEffect(() => {
    if (knownRef.current === null) {
      knownRef.current = new Set(items.map((i) => i.id))
      return
    }
    const fresh = items.filter((i) => !knownRef.current!.has(i.id) && !seen.has(i.id))
    for (const i of items) knownRef.current.add(i.id)
    if (fresh.length === 0) return
    const latest = fresh[0]
    if (systemRef.current && document.visibilityState === 'hidden') {
      for (const item of fresh) showSystemNotification(item)
    } else {
      setToast(latest)
    }
  }, [items, seen])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(id)
  }, [toast])

  const unreadIds = useMemo(
    () => new Set(items.filter((i) => !seen.has(i.id)).map((i) => i.id)),
    [items, seen],
  )

  const markAllRead = useCallback(() => {
    updateSeen(items.map((i) => i.id))
  }, [items, updateSeen])

  const activate = useCallback(
    (item: AppNotification) => {
      updateSeen([item.id])
      setToast(null)
      setCenterOpen(false)
      if (item.action) onNavigate(item.action)
    },
    [onNavigate, updateSeen],
  )

  const setCategory = useCallback((category: NotificationCategory, enabled: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev, [category]: enabled }
      saveCategoryPrefs(next)
      return next
    })
  }, [])

  const setSystemEnabled = useCallback(async (enabled: boolean) => {
    if (!enabled) {
      setSystemEnabledState(false)
      saveSystemEnabled(false)
      return
    }
    if (!systemNotificationsSupported()) return
    let result = Notification.permission
    if (result === 'default') {
      try {
        result = await Notification.requestPermission()
      } catch {
        result = Notification.permission
      }
    }
    setPermission(result)
    const on = result === 'granted'
    setSystemEnabledState(on)
    saveSystemEnabled(on)
  }, [])

  const sendTest = useCallback(() => {
    const test = {
      id: `test-${Date.now()}`,
      title: 'Привет от Сберкота!',
      body: 'Так будут выглядеть уведомления на телефоне',
    }
    if (systemEnabled && permission === 'granted') {
      showSystemNotification(test)
    }
    setToast({ ...test, kind: 'welcome', category: null })
  }, [systemEnabled, permission])

  const value = useMemo<NotificationsValue>(
    () => ({
      items,
      unreadCount: unreadIds.size,
      isUnread: (id) => unreadIds.has(id),
      markAllRead,
      centerOpen,
      openCenter: () => {
        setToast(null)
        setCenterOpen(true)
      },
      closeCenter: () => setCenterOpen(false),
      activate,
      prefs,
      setCategory,
      systemSupported: systemNotificationsSupported(),
      systemEnabled,
      systemPermission: permission,
      setSystemEnabled,
      sendTest,
      toast,
      dismissToast: () => setToast(null),
      now,
    }),
    [
      items,
      unreadIds,
      markAllRead,
      centerOpen,
      activate,
      prefs,
      setCategory,
      systemEnabled,
      permission,
      setSystemEnabled,
      sendTest,
      toast,
      now,
    ],
  )

  return (
    <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
  )
}
