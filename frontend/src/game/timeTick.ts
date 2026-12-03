import { MAX_OFFLINE_DECAY_MS, NEED_DECAY } from './balance.config'
import { resolveSleepIfDue } from './sleep'
import { clampStat } from './stats'
import type { GameState, NeedRemainders } from './types'

function decayOne(
  value: number,
  remainderMs: number,
  elapsedMs: number,
  intervalMs: number,
  amountPerTick: number,
): { value: number; remainderMs: number } {
  const totalMs = Math.max(0, remainderMs) + Math.max(0, elapsedMs)
  const ticks = Math.floor(totalMs / intervalMs)
  return {
    value: clampStat(value - amountPerTick * ticks),
    remainderMs: totalMs % intervalMs,
  }
}

/** Independent hunger / energy / mood decay while awake. */
function applyAwakeDecay(state: GameState, awakeMs: number): GameState {
  const hunger = decayOne(
    state.pet.hunger,
    state.needRemainderMs.hunger,
    awakeMs,
    NEED_DECAY.hunger.intervalMs,
    NEED_DECAY.hunger.amount,
  )
  const energy = decayOne(
    state.pet.energy,
    state.needRemainderMs.energy,
    awakeMs,
    NEED_DECAY.energy.intervalMs,
    NEED_DECAY.energy.amount,
  )
  const mood = decayOne(
    state.pet.mood,
    state.needRemainderMs.mood,
    awakeMs,
    NEED_DECAY.mood.intervalMs,
    NEED_DECAY.mood.amount,
  )

  const needRemainderMs: NeedRemainders = {
    hunger: hunger.remainderMs,
    energy: energy.remainderMs,
    mood: mood.remainderMs,
  }

  return {
    ...state,
    needRemainderMs,
    pet: {
      hunger: hunger.value,
      energy: energy.value,
      mood: mood.value,
    },
  }
}

/**
 * Учитывает сон и время бодрствования, в том числе после закрытия приложения.
 * Пока питомец спит, потребности не падают. Награда за сон — один раз при завершении.
 * После долгого отсутствия спад ограничен MAX_OFFLINE_DECAY_MS.
 * Прогресс (уровень, XP, бонусы, разблокировки) не сбрасывается.
 */
export function advanceGameTime(state: GameState, now = Date.now()): GameState {
  // При откате часов не начисляем ни расход, ни бесплатную энергию.
  if (now < state.lastTickAt) return state

  let current = state

  // Сон мог закончиться между последним сохранением и повторным открытием.
  if (current.sleepEndsAt !== null) {
    if (current.sleepEndsAt > now) {
      return { ...current, lastTickAt: now }
    }
    current = resolveSleepIfDue(current, now)
  }

  const awakeMs = Math.min(now - current.lastTickAt, MAX_OFFLINE_DECAY_MS)
  current = applyAwakeDecay(current, awakeMs)
  return { ...current, lastTickAt: now }
}
