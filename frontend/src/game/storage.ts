import {
  createEmptyEducationProgress,
  type EducationHistoryEntry,
  type EducationProgressState,
} from '../education/types'
import { createInitialState } from './initialState'
import { clampBonuses, clampStat } from './stats'
import {
  GAME_SCHEMA_VERSION,
  type GameState,
  type NeedRemainders,
  type PetState,
  type PurchaseHistoryEntry,
} from './types'

export const STORAGE_KEY = 'ulybka.game.v1'
export const STORAGE_BACKUP_KEY = 'ulybka.game.v1.bak'

export type LoadGameResult = {
  state: GameState
  recovered: boolean
  fromBackup: boolean
  error: string | null
}

export type SaveGameResult = {
  ok: boolean
  error?: string
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  if (!value.every((item) => typeof item === 'string')) return null
  return value
}

function normalizePurchase(raw: unknown): PurchaseHistoryEntry | null {
  if (!isObject(raw)) return null
  if (typeof raw.id !== 'string' || typeof raw.title !== 'string') return null
  if (typeof raw.at !== 'string') return null
  // Drop legacy seeded / example rows.
  if (raw.seeded === true) return null
  const amountKopecks = readNumber(raw.amountKopecks)
  const energyGranted = readNumber(raw.energyGranted)
  return {
    id: raw.id,
    title: raw.title,
    icon: typeof raw.icon === 'string' ? raw.icon : '🧾',
    at: raw.at,
    dateLabel: typeof raw.dateLabel === 'string' ? raw.dateLabel : '',
    timeLabel: typeof raw.timeLabel === 'string' ? raw.timeLabel : '',
    method:
      typeof raw.method === 'string' ? raw.method : 'Оплата улыбкой',
    rewardLabel:
      typeof raw.rewardLabel === 'string' ? raw.rewardLabel : '',
    amountKopecks: amountKopecks ?? undefined,
    currency: typeof raw.currency === 'string' ? raw.currency : undefined,
    placeId: typeof raw.placeId === 'string' ? raw.placeId : undefined,
    terminalId:
      typeof raw.terminalId === 'string' ? raw.terminalId : undefined,
    placeTitle:
      typeof raw.placeTitle === 'string' ? raw.placeTitle : undefined,
    energyGranted: energyGranted ?? undefined,
  }
}

function normalizePurchaseHistory(raw: unknown): PurchaseHistoryEntry[] {
  if (!Array.isArray(raw)) return []
  const out: PurchaseHistoryEntry[] = []
  for (const item of raw) {
    const row = normalizePurchase(item)
    if (row) out.push(row)
  }
  return out.sort((a, b) => {
    const tb = Date.parse(b.at)
    const ta = Date.parse(a.at)
    const nb = Number.isFinite(tb) ? tb : 0
    const na = Number.isFinite(ta) ? ta : 0
    if (nb !== na) return nb - na
    return a.id.localeCompare(b.id)
  })
}

function normalizePet(raw: unknown): PetState | null {
  if (!isObject(raw)) return null
  const hunger = readNumber(raw.hunger)
  const energy = readNumber(raw.energy)
  const mood = readNumber(raw.mood)
  if (hunger === null || energy === null || mood === null) return null
  return {
    hunger: clampStat(hunger),
    energy: clampStat(energy),
    mood: clampStat(mood),
  }
}

function normalizeNeedRemainders(raw: unknown, legacyAwake: number): NeedRemainders {
  if (isObject(raw)) {
    return {
      hunger: Math.max(0, readNumber(raw.hunger) ?? 0),
      energy: Math.max(0, readNumber(raw.energy) ?? 0),
      mood: Math.max(0, readNumber(raw.mood) ?? 0),
    }
  }
  const legacy = Math.max(0, legacyAwake)
  return { hunger: legacy, energy: legacy, mood: legacy }
}

/**
 * Migrates legacy saves:
 * - `playerEnergy` → `bonuses` (+ legacy `stars`)
 * - `awakeRemainderMs` → `needRemainderMs`
 * - schema &lt; 2 wipes purchaseHistory
 */
function normalizeState(raw: unknown, now: number): GameState | null {
  if (!isObject(raw)) return null

  const version = readNumber(raw.version)
  const level = readNumber(raw.level)
  const xp = readNumber(raw.xp) ?? 0
  const bonusesRaw =
    readNumber(raw.bonuses) ?? readNumber(raw.playerEnergy)
  const pet = normalizePet(raw.pet)
  const completedTaskIds = readStringArray(raw.completedTaskIds)
  const ownedItemIds = readStringArray(raw.ownedItemIds)

  if (
    version === null ||
    level === null ||
    bonusesRaw === null ||
    pet === null ||
    completedTaskIds === null ||
    ownedItemIds === null
  ) {
    return null
  }

  // One-shot migrate: fold legacy stars into bonuses, then drop stars.
  const legacyStars = readNumber(raw.stars) ?? 0
  const bonuses = clampBonuses(bonusesRaw + Math.max(0, legacyStars))

  const unlockedBadgeIds = readStringArray(raw.unlockedBadgeIds) ?? []
  const unlockedOutfitIds = readStringArray(raw.unlockedOutfitIds) ?? []
  const rewardEventIds = readStringArray(raw.rewardEventIds) ?? []
  const unlockedPlaceIds = readStringArray(raw.unlockedPlaceIds) ?? []
  const completedCareCount = readNumber(raw.completedCareCount) ?? 0

  // Migrate legacy single equippedOutfitId → clothing slot.
  const legacyEquipped =
    typeof raw.equippedOutfitId === 'string' ? raw.equippedOutfitId : null
  const clothingRaw =
    typeof raw.equippedClothingId === 'string'
      ? raw.equippedClothingId
      : legacyEquipped
  const accessoryRaw =
    typeof raw.equippedAccessoryId === 'string'
      ? raw.equippedAccessoryId
      : null

  const lastTickAt = readNumber(raw.lastTickAt) ?? now
  const legacyAwake = readNumber(raw.awakeRemainderMs) ?? 0
  const needRemainderMs = normalizeNeedRemainders(
    raw.needRemainderMs,
    legacyAwake,
  )
  const sleepEndsAt =
    raw.sleepEndsAt === null
      ? null
      : (readNumber(raw.sleepEndsAt) ?? null)
  const lastCareActionAt = Math.max(0, readNumber(raw.lastCareActionAt) ?? 0)
  const lastFreeEnergyDayKey =
    typeof raw.lastFreeEnergyDayKey === 'string'
      ? raw.lastFreeEnergyDayKey
      : null

  // Schema v2: wipe payment history (remove seeds and prior test rows).
  const purchaseHistory =
    version < 2 ? [] : normalizePurchaseHistory(raw.purchaseHistory)

  const education = normalizeEducation(raw.education)

  return {
    version: GAME_SCHEMA_VERSION,
    level: Math.max(1, Math.round(level)),
    xp: Math.max(0, Math.round(xp)),
    bonuses,
    pet,
    completedTaskIds,
    ownedItemIds,
    completedCareCount: Math.max(0, Math.round(completedCareCount)),
    unlockedBadgeIds,
    unlockedOutfitIds,
    equippedClothingId:
      clothingRaw && unlockedOutfitIds.includes(clothingRaw)
        ? clothingRaw
        : null,
    equippedAccessoryId:
      accessoryRaw && unlockedOutfitIds.includes(accessoryRaw)
        ? accessoryRaw
        : null,
    rewardEventIds,
    unlockedPlaceIds,
    purchaseHistory,
    lastTickAt: lastTickAt > 0 ? lastTickAt : now,
    needRemainderMs,
    sleepEndsAt,
    lastCareActionAt,
    lastFreeEnergyDayKey,
    education,
  }
}

function normalizeEducationHistory(raw: unknown): EducationHistoryEntry[] {
  if (!Array.isArray(raw)) return []
  const out: EducationHistoryEntry[] = []
  for (const item of raw) {
    if (!isObject(item)) continue
    if (typeof item.lessonId !== 'string' || typeof item.at !== 'string') continue
    out.push({
      lessonId: item.lessonId,
      at: item.at,
      rewardGranted: item.rewardGranted === true,
      bonusesGranted: Math.max(0, readNumber(item.bonusesGranted) ?? 0),
      xpGranted: Math.max(0, readNumber(item.xpGranted) ?? 0),
    })
  }
  return out.slice(0, 100)
}

function normalizeEducation(raw: unknown): EducationProgressState {
  if (!isObject(raw)) return createEmptyEducationProgress()
  return {
    completedLessonIds: readStringArray(raw.completedLessonIds) ?? [],
    unlockedThemeAchievementIds:
      readStringArray(raw.unlockedThemeAchievementIds) ?? [],
    history: normalizeEducationHistory(raw.history),
  }
}

function readAndNormalize(
  key: string,
  now: number,
): { state: GameState | null; error: string | null } {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return { state: null, error: null }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { state: null, error: 'corrupt_json' }
    }
    const state = normalizeState(parsed, now)
    if (!state) return { state: null, error: 'invalid_schema' }
    return { state, error: null }
  } catch {
    return { state: null, error: 'storage_unavailable' }
  }
}

/**
 * Load primary save; fall back to backup; otherwise fresh profile.
 * Never throws — corrupt data yields a recoverable result.
 */
export function loadGameState(now = Date.now()): LoadGameResult {
  const primary = readAndNormalize(STORAGE_KEY, now)
  if (primary.state) {
    return {
      state: primary.state,
      recovered: false,
      fromBackup: false,
      error: null,
    }
  }

  const backup = readAndNormalize(STORAGE_BACKUP_KEY, now)
  if (backup.state) {
    return {
      state: backup.state,
      recovered: true,
      fromBackup: true,
      error: primary.error ?? 'primary_missing',
    }
  }

  return {
    state: createInitialState(now),
    recovered: Boolean(primary.error || backup.error),
    fromBackup: false,
    error: primary.error ?? backup.error,
  }
}

/**
 * Persist state + rotate previous blob into backup.
 * Failures are returned — callers keep playing in memory.
 */
export function saveGameState(state: GameState): SaveGameResult {
  try {
    const payload = JSON.stringify(state)
    try {
      const previous = localStorage.getItem(STORAGE_KEY)
      if (previous) localStorage.setItem(STORAGE_BACKUP_KEY, previous)
    } catch {
      // Backup is best-effort.
    }
    localStorage.setItem(STORAGE_KEY, payload)
    return { ok: true }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'storage_write_failed'
    return { ok: false, error: message }
  }
}

/** Exposed for unit tests. */
export const __test__ = { normalizeState }
