import {
  DEMO_BONUS_TOP_UP,
  FREE_DAILY_PET_ENERGY,
} from './balance.config'
import { isDemoMode } from './demoMode'
import { withBonuses, withPetEnergy } from './stats'
import { todayKey } from './task'
import type { GameState } from './types'

export type BonusTopUpResult = {
  state: GameState
  gained: number
  message: string
  demoOnly: boolean
}

/**
 * Тестовое пополнение бонусов — только Demo Mode.
 * В обычном режиме ничего не начисляет.
 */
export function replenishPlayerEnergy(state: GameState): BonusTopUpResult {
  if (!isDemoMode()) {
    return {
      state,
      gained: 0,
      demoOnly: true,
      message: 'Тестовое пополнение бонусов доступно только в Demo Mode',
    }
  }
  const before = state.bonuses
  const next = withBonuses(state, before + DEMO_BONUS_TOP_UP)
  const gained = next.bonuses - before
  return {
    state: next,
    gained,
    demoOnly: true,
    message:
      gained > 0
        ? `Demo: бонусы пополнены на ${gained}`
        : 'Не удалось пополнить бонусы',
  }
}

export type FreeEnergyResult =
  | { ok: true; state: GameState; gained: number; message: string }
  | { ok: false; state: GameState; reason: string }

/**
 * Бесплатное восстановление энергии питомца (без покупок и биометрии).
 * Один раз в локальные сутки. Дополняет бесплатный сон.
 */
export function claimDailyFreePetEnergy(
  state: GameState,
  now = Date.now(),
): FreeEnergyResult {
  const day = todayKey(now)
  if (state.lastFreeEnergyDayKey === day) {
    return {
      ok: false,
      state,
      reason: 'Бесплатная энергия уже получена сегодня. Уложи котёнка спать 😴',
    }
  }
  if (state.pet.energy >= 100) {
    return { ok: false, state, reason: 'Энергия уже на максимуме' }
  }

  const gained = Math.min(FREE_DAILY_PET_ENERGY, 100 - state.pet.energy)
  if (gained <= 0) {
    return { ok: false, state, reason: 'Энергия уже на максимуме' }
  }

  const next = withPetEnergy(
    { ...state, lastFreeEnergyDayKey: day },
    state.pet.energy + gained,
  )
  return {
    ok: true,
    state: next,
    gained,
    message: `Бесплатно +${gained} энергии! Можно ещё уложить спать 😴`,
  }
}
