import type { GameState, PetState } from './types'

export function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

/** Bonuses (⚡) — never negative; not hard-capped like pet needs. */
export function clampBonuses(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.round(value))
}

/** Sad Mig pose when any need is empty (not a “death” / progress wipe). */
export function hasLowNeeds(pet: PetState): boolean {
  return pet.hunger <= 0 || pet.energy <= 0 || pet.mood <= 0
}

export function withPetEnergy(state: GameState, energy: number): GameState {
  return {
    ...state,
    pet: { ...state.pet, energy: clampStat(energy) },
  }
}

export function withBonuses(state: GameState, bonuses: number): GameState {
  return {
    ...state,
    bonuses: clampBonuses(bonuses),
  }
}

/** Care score = rounded average of hunger, pet energy, mood. */
export function carePercent(pet: PetState): number {
  return Math.round((pet.hunger + pet.energy + pet.mood) / 3)
}

export function petNeedsImproved(before: PetState, after: PetState): boolean {
  return (
    after.hunger > before.hunger ||
    after.energy > before.energy ||
    after.mood > before.mood
  )
}
