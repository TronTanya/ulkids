import { CARE_XP } from './balance.config'
import type { CareActionKind, GameState } from './types'

export { CARE_XP }

/** XP needed to go from `level` → `level + 1`. */
export function xpToNextLevel(level: number): number {
  return Math.max(50, Math.round(80 + level * 20))
}

export type XpGain = {
  state: GameState
  gained: number
  leveledUp: boolean
  levelsGained: number
}

/** Add XP and apply level-ups. Caps a single grant at a few levels. */
export function applyXp(state: GameState, amount: number): XpGain {
  if (amount <= 0) {
    return { state, gained: 0, leveledUp: false, levelsGained: 0 }
  }

  let xp = Math.max(0, Math.round(state.xp ?? 0)) + Math.round(amount)
  let level = Math.max(1, Math.round(state.level))
  let levelsGained = 0

  while (xp >= xpToNextLevel(level) && levelsGained < 5) {
    xp -= xpToNextLevel(level)
    level += 1
    levelsGained += 1
  }

  return {
    state: { ...state, xp, level },
    gained: Math.round(amount),
    leveledUp: levelsGained > 0,
    levelsGained,
  }
}

export function xpProgress(state: GameState): number {
  const need = xpToNextLevel(state.level)
  if (need <= 0) return 1
  return Math.max(0, Math.min(1, (state.xp ?? 0) / need))
}

export function xpLabel(state: GameState): string {
  return `${state.xp ?? 0} / ${xpToNextLevel(state.level)} XP`
}

export type { CareActionKind }
