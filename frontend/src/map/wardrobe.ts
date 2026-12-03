import {
  WARDROBE_CATALOG,
  type WardrobeItem,
  type WardrobeSlot,
} from './catalog'
import type { GameState } from '../game/types'
import {
  migOutfitLabel,
  resolveMigOutfit,
  type MigOutfitId,
} from '../game/migMascot'

export type IdleLook = {
  outfit: MigOutfitId
}

export function listWardrobeBySlot(
  state: GameState,
  slot: WardrobeSlot,
): WardrobeItem[] {
  return state.unlockedOutfitIds
    .map((id) => WARDROBE_CATALOG[id])
    .filter((item): item is WardrobeItem => !!item && item.slot === slot)
}

export function isItemEquipped(state: GameState, itemId: string): boolean {
  const item = WARDROBE_CATALOG[itemId]
  if (!item) return false
  if (item.slot === 'clothing') return state.equippedClothingId === itemId
  return state.equippedAccessoryId === itemId
}

export function clothingLabel(state: GameState): string {
  if (
    state.equippedClothingId &&
    WARDROBE_CATALOG[state.equippedClothingId]
  ) {
    return WARDROBE_CATALOG[state.equippedClothingId].title
  }
  return migOutfitLabel(resolveMigOutfit(state))
}

export function accessoryLabel(state: GameState): string {
  if (
    state.equippedAccessoryId &&
    WARDROBE_CATALOG[state.equippedAccessoryId]
  ) {
    return WARDROBE_CATALOG[state.equippedAccessoryId].title
  }
  return 'Без аксессуара'
}

/** Resolve Mig outfit for pet / wardrobe preview. */
export function resolveIdleLook(state: GameState): IdleLook {
  return { outfit: resolveMigOutfit(state) }
}

/**
 * When clothing and accessory belong to different sets, there is no sprite.
 * Returns Russian guidance about what to remove first.
 */
export function mixedSetBlockReason(
  state: GameState,
  nextItemId: string,
): string | null {
  const next = WARDROBE_CATALOG[nextItemId]
  if (!next) return null

  if (next.slot === 'clothing') {
    const accessory = state.equippedAccessoryId
      ? WARDROBE_CATALOG[state.equippedAccessoryId]
      : null
    if (accessory && accessory.setId !== next.setId) {
      return `Сначала снимите «${accessory.title}», чтобы надеть «${next.title}». Смешанный образ пока недоступен.`
    }
    return null
  }

  const clothing = state.equippedClothingId
    ? WARDROBE_CATALOG[state.equippedClothingId]
    : null
  if (clothing && clothing.setId !== next.setId) {
    return `Сначала снимите «${clothing.title}», чтобы надеть «${next.title}». Смешанный образ пока недоступен.`
  }
  return null
}
