import {
  CARE_XP,
  SLEEP_DURATION_MS,
  SLEEP_RECOVERY_ENERGY,
} from './balance.config'
import { petNeedsImproved, withPetEnergy } from './stats'
import type { GameState } from './types'
import { applyXp } from './xp'

export { SLEEP_DURATION_MS }

export function isPetSleeping(state: GameState, now = Date.now()): boolean {
  return state.sleepEndsAt !== null && state.sleepEndsAt > now
}

export function sleepRemainingMs(state: GameState, now = Date.now()): number {
  if (state.sleepEndsAt === null) return 0
  return Math.max(0, state.sleepEndsAt - now)
}

export function formatSleepRemaining(ms: number): string {
  const totalSec = Math.ceil(ms / 1000)
  const minutes = Math.floor(totalSec / 60)
  const seconds = totalSec % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function getSleepBlockReason(
  state: GameState,
  now = Date.now(),
): string | null {
  if (isPetSleeping(state, now)) return 'Котёнок уже спит'
  if (state.pet.energy >= 100) return 'Энергия уже на максимуме'
  return null
}

/** Starts sleep — XP and energy are granted only on successful completion. */
export function startSleep(state: GameState, now = Date.now()): GameState {
  return {
    ...state,
    sleepEndsAt: now + SLEEP_DURATION_MS,
    lastTickAt: now,
  }
}

/**
 * Однократное завершение сна — повторный вызов не дублирует награду.
 * XP начисляется только если энергия реально выросла.
 * lastTickAt ставится на момент пробуждения.
 */
export function resolveSleepIfDue(state: GameState, now = Date.now()): GameState {
  if (state.sleepEndsAt === null || state.sleepEndsAt > now) return state
  const wakeAt = Math.max(state.lastTickAt, state.sleepEndsAt)
  const beforePet = state.pet
  const recovered = withPetEnergy(
    {
      ...state,
      sleepEndsAt: null,
      lastTickAt: wakeAt,
    },
    state.pet.energy + SLEEP_RECOVERY_ENERGY,
  )

  if (!petNeedsImproved(beforePet, recovered.pet)) {
    return recovered
  }
  return applyXp(recovered, CARE_XP.sleep).state
}
