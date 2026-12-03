import { createEmptyEducationProgress } from '../education/types'
import {
  INITIAL_BONUSES,
  INITIAL_LEVEL,
  INITIAL_PET,
  INITIAL_XP,
} from './balance.config'
import { GAME_SCHEMA_VERSION, type GameState } from './types'

export const DEFAULT_SPEECH = 'Привет! 💚 Давай позаботимся обо мне сегодня?'

export function createInitialState(now = Date.now()): GameState {
  return {
    version: GAME_SCHEMA_VERSION,
    level: INITIAL_LEVEL,
    xp: INITIAL_XP,
    bonuses: INITIAL_BONUSES,
    pet: {
      hunger: INITIAL_PET.hunger,
      energy: INITIAL_PET.energy,
      mood: INITIAL_PET.mood,
    },
    completedTaskIds: [],
    ownedItemIds: [],
    completedCareCount: 0,
    unlockedBadgeIds: [],
    unlockedOutfitIds: [],
    equippedClothingId: null,
    equippedAccessoryId: null,
    rewardEventIds: [],
    unlockedPlaceIds: [],
    purchaseHistory: [],
    lastTickAt: now,
    needRemainderMs: { hunger: 0, energy: 0, mood: 0 },
    sleepEndsAt: null,
    lastCareActionAt: 0,
    lastFreeEnergyDayKey: null,
    education: createEmptyEducationProgress(),
  }
}
