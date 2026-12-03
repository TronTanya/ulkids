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
import type { GameController } from '../game/useGameState'
import type { AppNotification } from '../notifications/feed'
import { loadPlayerName } from '../profile/profilePrefs'
import {
  createQuest,
  familyAvailable,
  familyErrorText,
  fetchFamily,
  fetchTemplates,
  joinFamily,
  leaveFamily,
  markQuestDone,
  sberJoinFamily,
  SBER_FAMILY_ID,
  type FamilySnapshot,
  type QuestTemplate,
} from './api'

const POLL_MS = 5000
const LINKED_KEY = 'ulybka.family.linked'
/** Ребёнок сам вышел из семьи — не подключаем снова через Сбер ID. */
const SBER_OPT_OUT_KEY = 'ulybka.family.sberOptOut'

function sberOptedOut(): boolean {
  try {
    return localStorage.getItem(SBER_OPT_OUT_KEY) === 'true'
  } catch {
    return false
  }
}

function setSberOptOut(value: boolean) {
  try {
    if (value) localStorage.setItem(SBER_OPT_OUT_KEY, 'true')
    else localStorage.removeItem(SBER_OPT_OUT_KEY)
  } catch {
    /* ignore */
  }
}

export type FamilyStatus = 'off' | 'loading' | 'none' | 'linked'

export type FamilyValue = {
  status: FamilyStatus
  snapshot: FamilySnapshot | null
  templates: QuestTemplate[]
  busy: boolean
  error: string
  offline: boolean
  pageOpen: boolean
  openPage: () => void
  closePage: () => void
  join: (code: string, name: string) => Promise<boolean>
  startQuest: (templateId: string) => Promise<boolean>
  completeMyPart: (questId: string) => Promise<void>
  leave: () => Promise<void>
  refresh: () => Promise<void>
  /** Items for the shared notification feed. */
  notificationItems: AppNotification[]
  activeCount: number
}

const FamilyContext = createContext<FamilyValue | null>(null)

export function useFamily(): FamilyValue | null {
  return useContext(FamilyContext)
}

function loadLinked(): boolean {
  try {
    return localStorage.getItem(LINKED_KEY) === 'true'
  } catch {
    return false
  }
}

function saveLinked(linked: boolean) {
  try {
    localStorage.setItem(LINKED_KEY, String(linked))
  } catch {
    /* ignore */
  }
}

function parentName(snapshot: FamilySnapshot): string {
  return snapshot.members.find((m) => m.role === 'parent')?.name ?? 'Взрослый'
}

function buildFamilyNotifications(snapshot: FamilySnapshot | null): AppNotification[] {
  if (!snapshot) return []
  const items: AppNotification[] = []
  const adult = parentName(snapshot)
  for (const q of snapshot.quests) {
    if (q.status === 'done') {
      items.push({
        id: `fam-done-${q.id}`,
        kind: 'family',
        category: 'family',
        title: 'Семейный квест выполнен!',
        body: `${q.emoji} «${q.title}» — +${q.rewardBonuses} бонусов`,
        at: q.completedAt ?? undefined,
        action: 'family',
      })
      continue
    }
    if (q.parent.doneAt && !q.child.doneAt) {
      items.push({
        id: `fam-parent-${q.id}`,
        kind: 'family',
        category: 'family',
        title: `${q.parent.by ?? adult} отметил(а) свою часть`,
        body: `${q.emoji} «${q.title}»: осталось твоё задание`,
        at: q.parent.doneAt,
        action: 'family',
      })
    }
    if (q.createdByRole === 'parent') {
      items.push({
        id: `fam-new-${q.id}`,
        kind: 'family',
        category: 'family',
        title: `${adult} прислал(а) семейный квест`,
        body: `${q.emoji} «${q.title}» — ${q.childTask}`,
        at: q.createdAt,
        action: 'family',
      })
    }
  }
  const joinedAt = snapshot.members.find((m) => m.me)?.joinedAt
  items.push({
    id: `fam-joined-${snapshot.family.id}`,
    kind: 'family',
    category: 'family',
    title: 'Ты в семье!',
    body: `${adult} и ты теперь проходите квесты вместе`,
    at: joinedAt,
    action: 'family',
  })
  return items
}

export function FamilyProvider({ game, children }: { game: GameController; children: ReactNode }) {
  const enabled = familyAvailable()
  const [snapshot, setSnapshot] = useState<FamilySnapshot | null>(null)
  const [status, setStatus] = useState<FamilyStatus>(() =>
    !enabled ? 'off' : loadLinked() ? 'loading' : 'none',
  )
  const [templates, setTemplates] = useState<QuestTemplate[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [pageOpen, setPageOpen] = useState(false)
  const [checked, setChecked] = useState(false)
  const sberTried = useRef(false)

  const apply = useCallback((next: FamilySnapshot | null) => {
    setSnapshot(next)
    setStatus(next ? 'linked' : 'none')
    saveLinked(Boolean(next))
    setOffline(false)
  }, [])

  const refresh = useCallback(async () => {
    if (!enabled) return
    try {
      apply(await fetchFamily())
      setChecked(true)
    } catch {
      setOffline(true)
      setStatus((s) => (s === 'loading' ? 'none' : s))
    }
  }, [enabled, apply])

  // First load + polling while linked or while the family page is open.
  const statusRef = useRef(status)
  statusRef.current = status
  useEffect(() => {
    if (!enabled) return
    void refresh()
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      if (statusRef.current === 'linked' || statusRef.current === 'loading') void refresh()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, refresh])

  // Вход через Сбер ID (имитация): Алина сразу в семье со взрослым.
  useEffect(() => {
    if (!enabled || !checked || sberTried.current || sberOptedOut()) return
    if (status === 'linked' && snapshot?.family.id === SBER_FAMILY_ID) return
    sberTried.current = true
    sberJoinFamily(loadPlayerName()).then(apply, () => undefined)
  }, [enabled, checked, status, snapshot, apply])

  useEffect(() => {
    if (!enabled || !pageOpen || templates.length > 0) return
    fetchTemplates().then(setTemplates, () => undefined)
  }, [enabled, pageOpen, templates.length])

  // Finished quests pay out bonuses once (idempotent by event id).
  const grant = game.grantFamilyReward
  useEffect(() => {
    if (!snapshot || snapshot.me.role !== 'child') return
    for (const q of snapshot.quests) {
      if (q.status === 'done') grant(`family-quest:${q.id}`, q.rewardBonuses, q.title)
    }
  }, [snapshot, grant])

  const run = useCallback(
    async (task: () => Promise<FamilySnapshot>, fallback: string) => {
      setBusy(true)
      setError('')
      try {
        apply(await task())
        return true
      } catch (e) {
        setError(familyErrorText(e, fallback))
        return false
      } finally {
        setBusy(false)
      }
    },
    [apply],
  )

  const join = useCallback(
    (code: string, name: string) => {
      setSberOptOut(false)
      return run(() => joinFamily(code, name), 'Не получилось подключиться')
    },
    [run],
  )
  const startQuest = useCallback(
    (templateId: string) => run(() => createQuest(templateId), 'Не получилось начать квест'),
    [run],
  )
  const completeMyPart = useCallback(
    async (questId: string) => {
      await run(() => markQuestDone(questId), 'Не получилось отметить')
    },
    [run],
  )
  const leave = useCallback(async () => {
    setBusy(true)
    try {
      await leaveFamily()
      setSberOptOut(true)
      apply(null)
    } catch (e) {
      setError(familyErrorText(e, 'Не получилось выйти'))
    } finally {
      setBusy(false)
    }
  }, [apply])

  const notificationItems = useMemo(() => buildFamilyNotifications(snapshot), [snapshot])
  const activeCount = snapshot?.quests.filter((q) => q.status === 'active').length ?? 0

  const value = useMemo<FamilyValue>(
    () => ({
      status,
      snapshot,
      templates,
      busy,
      error,
      offline,
      pageOpen,
      openPage: () => {
        setError('')
        setPageOpen(true)
      },
      closePage: () => setPageOpen(false),
      join,
      startQuest,
      completeMyPart,
      leave,
      refresh,
      notificationItems,
      activeCount,
    }),
    [status, snapshot, templates, busy, error, offline, pageOpen, join, startQuest, completeMyPart, leave, refresh, notificationItems, activeCount],
  )

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>
}
