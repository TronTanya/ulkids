import { CARE_ACTION_COOLDOWN_MS, CARE_BALANCE, CARE_XP } from './balance.config'
import { getCareSpeech } from './dialogue'
import { getSleepBlockReason, isPetSleeping, startSleep } from './sleep'
import { clampStat, petNeedsImproved } from './stats'
import type {
  CareActionKind,
  CareActionResult,
  GameState,
  PetState,
} from './types'
import { applyXp } from './xp'

type ImmediateCareKind = Exclude<CareActionKind, 'sleep'>

/** Действие меняет потребности только ПОСЛЕ завершения игровой анимации. */
function applyNeeds(pet: PetState, kind: ImmediateCareKind): PetState {
  const rule = CARE_BALANCE[kind]
  return {
    hunger: clampStat(pet.hunger + rule.hunger),
    energy: clampStat(pet.energy + rule.energy),
    mood: clampStat(pet.mood + rule.mood),
  }
}

/**
 * Прерывание сна не выдаёт награду за неоконченный сон
 * (ни энергию, ни XP).
 */
export function wakePetIfSleeping(
  state: GameState,
  now = Date.now(),
): GameState {
  if (!isPetSleeping(state, now)) return state
  return {
    ...state,
    sleepEndsAt: null,
    lastTickAt: now,
  }
}

export function getCareBlockReason(
  state: GameState,
  kind: CareActionKind,
  now = Date.now(),
): string | null {
  if (kind === 'sleep') return getSleepBlockReason(state, now)

  if (
    state.lastCareActionAt > 0 &&
    now - state.lastCareActionAt < CARE_ACTION_COOLDOWN_MS
  ) {
    return 'Подожди чуть-чуть…'
  }

  // Иначе кормление на полной сытости давало бы бесконечный XP.
  if (kind === 'feed' && state.pet.hunger >= 95) {
    return 'Котёнок уже сыт. Покорми его чуть позже 🍽️'
  }

  if (kind !== 'feed') {
    const nextMood = clampStat(state.pet.mood + CARE_BALANCE[kind].mood)
    if (nextMood <= state.pet.mood) {
      return 'Котёнку уже весело. Загляни чуть позже 💛'
    }
  }

  const minimum = CARE_BALANCE[kind].minEnergy
  if (state.pet.energy < minimum) {
    return `Нужно минимум ${minimum} энергии. Котёнок хочет спать 😴`
  }
  return null
}

/** Применяет уход только при достаточном запасе сил и реальном улучшении. */
export function applyCareAction(
  state: GameState,
  kind: CareActionKind,
  now = Date.now(),
): CareActionResult {
  const reason = getCareBlockReason(state, kind, now)
  if (reason) return { ok: false, state, reason }

  if (kind === 'sleep') {
    const slept = {
      ...startSleep(state, now),
      lastCareActionAt: now,
    }
    // XP только после успешного завершения сна (resolveSleepIfDue).
    return {
      ok: true,
      state: slept,
      speech: getCareSpeech('sleep'),
      xpGained: 0,
    }
  }

  const awake = wakePetIfSleeping(state, now)
  const before = awake.pet
  const pet = applyNeeds(awake.pet, kind)
  if (!petNeedsImproved(before, pet)) {
    return {
      ok: false,
      state: awake,
      reason: 'Котёнку хорошо)',
    }
  }

  const afterNeeds: GameState = {
    ...awake,
    pet,
    completedCareCount: (awake.completedCareCount ?? 0) + 1,
    lastCareActionAt: now,
  }
  const withXp = applyXp(afterNeeds, CARE_XP[kind])
  return {
    ok: true,
    state: withXp.state,
    speech: getCareSpeech(kind),
    xpGained: withXp.gained,
  }
}

export function isCareActionKind(value: string): value is CareActionKind {
  return (
    value === 'feed' ||
    value === 'wash' ||
    value === 'play' ||
    value === 'clean' ||
    value === 'sleep'
  )
}
