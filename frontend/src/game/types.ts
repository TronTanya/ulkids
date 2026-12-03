import type { EducationProgressState } from '../education/types'

export const GAME_SCHEMA_VERSION = 4

export type PetState = {
  hunger: number
  energy: number
  mood: number
}

/** Per-need decay remainders (ms carried between ticks). */
export type NeedRemainders = {
  hunger: number
  energy: number
  mood: number
}

/** Persisted payment row. */
export type PurchaseHistoryEntry = {
  id: string
  title: string
  icon: string
  at: string
  dateLabel: string
  timeLabel: string
  method: string
  rewardLabel: string
  amountKopecks?: number
  currency?: string
  placeId?: string
  terminalId?: string
  placeTitle?: string
  energyGranted?: number
}

export type GameState = {
  version: number
  level: number
  /** Progress toward the next level (resets on level-up). */
  xp: number
  /**
   * Virtual currency (⚡ in UI).
   * Independent from pet.energy.
   */
  bonuses: number
  pet: PetState
  completedTaskIds: string[]
  ownedItemIds: string[]
  /** Successful care actions (feed/wash/play/clean) for rewards progress */
  completedCareCount: number
  /** Map / partner badge unlocks */
  unlockedBadgeIds: string[]
  /** Pet wardrobe unlocks (clothing + accessories) */
  unlockedOutfitIds: string[]
  /** Clothing slot: null = default green hoodie */
  equippedClothingId: string | null
  /** Accessory slot: null = none */
  equippedAccessoryId: string | null
  /** Deduped purchase / visit event IDs */
  rewardEventIds: string[]
  /** Bonus-shop unlocked place IDs (extra map points) */
  unlockedPlaceIds: string[]
  /** Successful payments from Home and map. */
  purchaseHistory: PurchaseHistoryEntry[]
  lastTickAt: number
  /** Fractional awake time per need (for independent decay intervals). */
  needRemainderMs: NeedRemainders
  sleepEndsAt: number | null
  /** Anti double-tap for care rewards (epoch ms). */
  lastCareActionAt: number
  /** Local day key (YYYY-MM-DD) of last free pet-energy claim. */
  lastFreeEnergyDayKey: string | null
  /** Financial-literacy education progress (lessons, themes, history). */
  education: EducationProgressState
}

export type CareActionKind = 'feed' | 'wash' | 'play' | 'clean' | 'sleep'

export type CareActionResult =
  | { ok: true; state: GameState; speech: string; xpGained: number }
  | { ok: false; state: GameState; reason: string }
