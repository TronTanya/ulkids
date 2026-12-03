import { listEducationAchievements } from '../education/achievements'
import { ACHIEVEMENT_CODE_ID } from '../game/ids'
import { hasCodeAchievement } from '../game/task'
import type { GameState } from '../game/types'
import { TERMINAL_CATALOG } from '../map/catalog'
import {
  FEATURED_ACHIEVEMENTS,
  LOCATION_REWARDS,
  type AchievementStatus,
  type FeaturedAchievementDef,
  type LocationRewardDef,
} from './catalog'

export type AchievementView = {
  id: string
  title: string
  description: string
  status: AchievementStatus
  current: number
  target: number
  progressLabel: string
  actionLabel: string
  action: FeaturedAchievementDef['action'] | 'map'
  kind: 'featured' | 'location'
  placeTitle?: string
}

function uniqueRewardedTerminals(state: GameState): Set<string> {
  const ids = new Set<string>()
  for (const eventId of state.rewardEventIds) {
    const match = /^(?:purchase|visit):([^:]+):/.exec(eventId)
    if (match) ids.add(match[1])
  }
  // Also count badges already unlocked for places (legacy saves).
  for (const place of TERMINAL_CATALOG) {
    if (place.badgeId && state.unlockedBadgeIds.includes(place.badgeId)) {
      ids.add(place.terminalId)
    }
  }
  return ids
}

function hasSmilePayment(state: GameState): boolean {
  if (state.rewardEventIds.some((id) => id.startsWith('purchase:'))) {
    return true
  }
  return TERMINAL_CATALOG.some(
    (place) =>
      place.rewardRule.kind === 'first_purchase' &&
      place.badgeId !== null &&
      state.unlockedBadgeIds.includes(place.badgeId),
  )
}

function featuredProgress(
  def: FeaturedAchievementDef,
  state: GameState,
): { current: number; done: boolean } {
  if (def.id === 'caring-owner') {
    const current = Math.min(def.target, state.completedCareCount ?? 0)
    return { current, done: current >= def.target }
  }
  if (def.id === 'smile-payment') {
    const done = hasSmilePayment(state)
    return { current: done ? 1 : 0, done }
  }
  if (def.id === 'city-explorer') {
    const current = Math.min(def.target, uniqueRewardedTerminals(state).size)
    return { current, done: current >= def.target }
  }
  if (def.id === ACHIEVEMENT_CODE_ID) {
    const done = hasCodeAchievement(state)
    return { current: done ? 1 : 0, done }
  }
  return { current: 0, done: false }
}

function toStatus(current: number, target: number, done: boolean): AchievementStatus {
  if (done || current >= target) return 'done'
  if (current > 0) return 'progress'
  return 'locked'
}

function progressLabel(current: number, target: number, status: AchievementStatus): string {
  if (status === 'done') return 'Получено'
  if (target <= 1) return status === 'locked' ? 'Закрыто' : 'В процессе'
  return `${current} / ${target}`
}

export function listFeaturedAchievements(state: GameState): AchievementView[] {
  return FEATURED_ACHIEVEMENTS.map((def) => {
    const { current, done } = featuredProgress(def, state)
    const status = toStatus(current, def.target, done)
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      status,
      current,
      target: def.target,
      progressLabel: progressLabel(current, def.target, status),
      actionLabel: def.actionLabel,
      action: def.action,
      kind: 'featured',
    }
  })
}

export function listLocationAchievements(state: GameState): AchievementView[] {
  return LOCATION_REWARDS.map((def: LocationRewardDef) => {
    const done = state.unlockedBadgeIds.includes(def.badgeId)
    const status: AchievementStatus = done ? 'done' : 'locked'
    return {
      id: def.id,
      title: def.title,
      description: def.description,
      status,
      current: done ? 1 : 0,
      target: 1,
      progressLabel: progressLabel(done ? 1 : 0, 1, status),
      actionLabel: 'На карту',
      action: 'map',
      kind: 'location',
      placeTitle: def.placeTitle,
    }
  })
}

export function listEducationThemeAchievements(
  state: GameState,
): AchievementView[] {
  return listEducationAchievements(state).map((a) => {
    const status: AchievementStatus = a.unlocked
      ? 'done'
      : a.current > 0
        ? 'progress'
        : 'locked'
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      status,
      current: a.current,
      target: a.target,
      progressLabel: progressLabel(a.current, a.target, status),
      actionLabel: 'К заданию',
      action: 'task',
      kind: 'featured',
    }
  })
}

export function listAllAchievements(state: GameState): AchievementView[] {
  return [
    ...listFeaturedAchievements(state),
    ...listEducationThemeAchievements(state),
    ...listLocationAchievements(state),
  ]
}

export function rewardsProgressSummary(state: GameState): {
  unlocked: number
  total: number
  ratio: number
  label: string
} {
  const all = listAllAchievements(state)
  const total = all.length
  const unlocked = all.filter((a) => a.status === 'done').length
  if (total === 0) {
    return { unlocked: 0, total: 0, ratio: 0, label: 'Пока нет достижений' }
  }
  return {
    unlocked,
    total,
    ratio: unlocked / total,
    label: `${unlocked} / ${total}`,
  }
}
