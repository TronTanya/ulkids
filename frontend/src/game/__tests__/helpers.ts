import { createInitialState } from '../initialState'
import type { GameState, PetState } from '../types'

export function baseState(
  overrides: Partial<GameState> = {},
  petOverrides: Partial<PetState> = {},
): GameState {
  const base = createInitialState(1_700_000_000_000)
  return {
    ...base,
    ...overrides,
    pet: { ...base.pet, ...petOverrides, ...overrides.pet },
  }
}
