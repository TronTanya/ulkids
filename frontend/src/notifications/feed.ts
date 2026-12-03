import { isDailyEducationSetComplete, todayKey } from '../education/daily'
import { isPetSleeping } from '../game/sleep'
import type { GameState } from '../game/types'
import { formatRub, listAllPurchases } from '../profile/purchases'
import { listAllAchievements } from '../rewards/progress'

export type NotificationKind =
  | 'payment'
  | 'achievement'
  | 'level'
  | 'pet'
  | 'task'
  | 'family'
  | 'welcome'

/** Where a tap on the notification leads. */
export type NotificationAction = 'home' | 'pet' | 'achievements' | 'task' | 'family'

export type NotificationCategory = 'payments' | 'rewards' | 'pet' | 'tasks' | 'family'

export type AppNotification = {
  id: string
  kind: NotificationKind
  category: NotificationCategory | null
  title: string
  body: string
  /** Epoch ms when known (payments); used for the time label and order. */
  at?: number
  action?: NotificationAction
}

export type NotificationCategoryPrefs = Record<NotificationCategory, boolean>

export const DEFAULT_CATEGORY_PREFS: NotificationCategoryPrefs = {
  payments: true,
  rewards: true,
  pet: true,
  tasks: true,
  family: true,
}

/** A need at or below this value makes Mig call the player. */
export const PET_ALERT_LEVEL = 30

const MAX_PAYMENTS = 10

/**
 * Builds the notification feed from game state.
 * Ids are stable, so "seen" marks survive reloads; live alerts (pet needs,
 * daily tasks) carry the day key so they can come back on another day.
 */
export function buildNotifications(
  state: GameState,
  prefs: NotificationCategoryPrefs = DEFAULT_CATEGORY_PREFS,
  now = Date.now(),
): AppNotification[] {
  const day = todayKey(now)
  const live: AppNotification[] = []
  const dated: AppNotification[] = []
  const rest: AppNotification[] = []

  if (prefs.pet && !isPetSleeping(state, now)) {
    const { hunger, energy, mood } = state.pet
    if (hunger <= PET_ALERT_LEVEL) {
      live.push({
        id: `pet-hunger-${day}`,
        kind: 'pet',
        category: 'pet',
        title: 'Сберкот проголодался',
        body: 'Покорми меня? Я жду в комнате',
        action: 'pet',
      })
    }
    if (energy <= PET_ALERT_LEVEL) {
      live.push({
        id: `pet-energy-${day}`,
        kind: 'pet',
        category: 'pet',
        title: 'Сборкот устал',
        body: 'Уложи меня поспать, чтобы набраться сил',
        action: 'pet',
      })
    }
    if (mood <= PET_ALERT_LEVEL) {
      live.push({
        id: `pet-mood-${day}`,
        kind: 'pet',
        category: 'pet',
        title: 'Сберкоту скучно',
        body: 'Давай поиграем вместе!',
        action: 'pet',
      })
    }
  }

  if (prefs.tasks && !isDailyEducationSetComplete(state.completedTaskIds, now)) {
    live.push({
      id: `task-${day}`,
      kind: 'task',
      category: 'tasks',
      title: 'Новые задания дня',
      body: 'Ответь на вопросы про деньги и получи бонусы',
      action: 'task',
    })
  }

  if (prefs.payments) {
    for (const p of listAllPurchases(state).slice(0, MAX_PAYMENTS)) {
      const at = Date.parse(p.at)
      const amount =
        typeof p.amountKopecks === 'number' ? `, ${formatRub(p.amountKopecks)}` : ''
      dated.push({
        id: `pay-${p.id}`,
        kind: 'payment',
        category: 'payments',
        title: 'Оплата прошла!',
        body: `${p.placeTitle ?? p.title}${amount} • ${p.rewardLabel}`,
        at: Number.isFinite(at) ? at : undefined,
        action: 'home',
      })
    }
  }

  if (prefs.rewards) {
    if (state.level > 1) {
      rest.push({
        id: `level-${state.level}`,
        kind: 'level',
        category: 'rewards',
        title: `Новый уровень ${state.level}!`,
        body: 'Сберкот стал ещё взрослее. Так держать!',
        action: 'achievements',
      })
    }
    for (const a of listAllAchievements(state)) {
      if (a.status !== 'done') continue
      rest.push({
        id: `ach-${a.id}`,
        kind: 'achievement',
        category: 'rewards',
        title: 'Новое достижение!',
        body: `«${a.title}» уже в коллекции`,
        action: 'achievements',
      })
    }
  }

  rest.push({
    id: 'welcome',
    kind: 'welcome',
    category: null,
    title: 'Добро пожаловать',
    body: 'Добро пожаловать в «Улыбку»! Я Сберкот, твой питомец',
    action: 'pet',
  })

  return [...live, ...dated, ...rest]
}

/** «Только что», «5 мин назад», «Сегодня, 14:05», «12.03, 09:30». */
export function notificationTimeLabel(at: number, now = Date.now()): string {
  const diff = now - at
  if (diff < 60_000) return 'Только что'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} мин назад`
  const date = new Date(at)
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  if (todayKey(at) === todayKey(now)) return `Сегодня, ${time}`
  if (todayKey(at + 86_400_000) === todayKey(now)) return `Вчера, ${time}`
  return `${date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })}, ${time}`
}
