import { BADGE_CATALOG, WARDROBE_CATALOG } from './catalog'
import type { GameState } from '../game/types'
import type { MapPlace } from './types'
import { mixedSetBlockReason } from './wardrobe'

export type PaymentOutcome = 'approved' | 'declined' | 'canceled'

export type RewardActionResult =
  | { ok: true; state: GameState; message: string }
  | { ok: false; state: GameState; reason: string }

export function rewardNote(result: RewardActionResult): string {
  return result.ok ? result.message : result.reason
}

function uniquePush(list: string[], id: string): string[] {
  return list.includes(id) ? list : [...list, id]
}

export function hasBadge(state: GameState, badgeId: string): boolean {
  return state.unlockedBadgeIds.includes(badgeId)
}

export function hasOutfit(state: GameState, outfitId: string): boolean {
  return state.unlockedOutfitIds.includes(outfitId)
}

export function hasRewardEvent(state: GameState, eventId: string): boolean {
  return state.rewardEventIds.includes(eventId)
}

export function listUnlockedBadges(state: GameState) {
  return state.unlockedBadgeIds
    .map((id) => BADGE_CATALOG[id])
    .filter(Boolean)
}

export function listUnlockedOutfits(state: GameState) {
  return state.unlockedOutfitIds
    .map((id) => WARDROBE_CATALOG[id])
    .filter(Boolean)
}

/** First successful purchase — grants badge + wardrobe items once. */
export function applyPlacePurchase(
  state: GameState,
  place: MapPlace,
  outcome: PaymentOutcome,
  eventId: string,
): RewardActionResult {
  if (place.rewardRule.kind !== 'first_purchase') {
    return { ok: false, state, reason: 'Здесь нет покупки с наградой' }
  }
  if (place.terminalStatus !== 'available') {
    return {
      ok: false,
      state,
      reason: 'Терминал недоступен для оплаты',
    }
  }
  if (outcome === 'canceled') {
    return { ok: false, state, reason: 'Оплата отменена' }
  }
  if (outcome === 'declined') {
    return { ok: false, state, reason: 'Оплата отклонена' }
  }
  if (hasRewardEvent(state, eventId)) {
    return { ok: false, state, reason: 'Награда уже получена' }
  }

  const { badgeId, unlockItemIds, unlockTitle } = place.rewardRule
  const allItemsOwned = unlockItemIds.every((id) => hasOutfit(state, id))
  if (hasBadge(state, badgeId) && allItemsOwned) {
    return {
      ok: false,
      state: {
        ...state,
        rewardEventIds: uniquePush(state.rewardEventIds, eventId),
      },
      reason: 'Награда уже открыта',
    }
  }

  let nextOutfits = state.unlockedOutfitIds
  for (const id of unlockItemIds) {
    nextOutfits = uniquePush(nextOutfits, id)
  }

  return {
    ok: true,
    message: unlockTitle ?? 'Награда получена! Значок и наряд открыты.',
    state: {
      ...state,
      unlockedBadgeIds: uniquePush(state.unlockedBadgeIds, badgeId),
      unlockedOutfitIds: nextOutfits,
      rewardEventIds: uniquePush(state.rewardEventIds, eventId),
    },
  }
}

export function applyVerifiedVisit(
  state: GameState,
  place: MapPlace,
  eventId: string,
): RewardActionResult {
  if (place.rewardRule.kind !== 'verified_visit') {
    return { ok: false, state, reason: 'Здесь нет награды за визит' }
  }
  if (place.terminalStatus !== 'available') {
    return { ok: false, state, reason: 'Терминал недоступен' }
  }
  if (hasRewardEvent(state, eventId)) {
    return { ok: false, state, reason: 'Визит уже отмечен' }
  }
  const { badgeId, unlockItemIds = [], unlockTitle } = place.rewardRule
  const allItemsOwned = unlockItemIds.every((id) => hasOutfit(state, id))
  if (hasBadge(state, badgeId) && allItemsOwned) {
    return {
      ok: false,
      state: {
        ...state,
        rewardEventIds: uniquePush(state.rewardEventIds, eventId),
      },
      reason: 'Награда за визит уже получена',
    }
  }

  let nextOutfits = state.unlockedOutfitIds
  for (const id of unlockItemIds) {
    nextOutfits = uniquePush(nextOutfits, id)
  }

  return {
    ok: true,
    message: unlockTitle ?? 'Визит отмечен! Значок открыт.',
    state: {
      ...state,
      unlockedBadgeIds: uniquePush(state.unlockedBadgeIds, badgeId),
      unlockedOutfitIds: nextOutfits,
      rewardEventIds: uniquePush(state.rewardEventIds, eventId),
    },
  }
}

/** Equip an unlocked item into its slot (clothing or accessory). */
export function equipOutfit(
  state: GameState,
  itemId: string,
): RewardActionResult {
  const item = WARDROBE_CATALOG[itemId]
  if (!item || !hasOutfit(state, itemId)) {
    return { ok: false, state, reason: 'Сначала откройте этот предмет' }
  }
  const blocked = mixedSetBlockReason(state, itemId)
  if (blocked) {
    return { ok: false, state, reason: blocked }
  }
  if (item.slot === 'clothing') {
    return {
      ok: true,
      message: `${item.title} надет`,
      state: { ...state, equippedClothingId: itemId },
    }
  }
  return {
    ok: true,
    message: `${item.title} надет`,
    state: { ...state, equippedAccessoryId: itemId },
  }
}

/** Remove item from its slot; stays unlocked. Other slot unchanged. */
export function unequipOutfit(
  state: GameState,
  itemId?: string | null,
): GameState {
  if (!itemId) {
    return {
      ...state,
      equippedClothingId: null,
      equippedAccessoryId: null,
    }
  }
  const item = WARDROBE_CATALOG[itemId]
  if (!item) return state
  if (item.slot === 'clothing') {
    return { ...state, equippedClothingId: null }
  }
  return { ...state, equippedAccessoryId: null }
}

export function toggleWardrobeItem(
  state: GameState,
  itemId: string,
): RewardActionResult {
  const item = WARDROBE_CATALOG[itemId]
  if (!item || !hasOutfit(state, itemId)) {
    return { ok: false, state, reason: 'Сначала откройте этот предмет' }
  }
  const equipped =
    item.slot === 'clothing'
      ? state.equippedClothingId === itemId
      : state.equippedAccessoryId === itemId
  if (equipped) {
    return {
      ok: true,
      message:
        item.slot === 'clothing'
          ? 'Зелёный худи снова на котёнке'
          : 'Аксессуар снят',
      state: unequipOutfit(state, itemId),
    }
  }
  return equipOutfit(state, itemId)
}
