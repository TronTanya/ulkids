import { describe, expect, it } from 'vitest'
import { createInitialState } from '../game/initialState'
import {
  ACCESSORY_FOX_MASK,
  OUTFIT_BARISTA_APRON,
  OUTFIT_SHINOBI,
  TERMINAL_CATALOG,
  getPlaceById,
} from './catalog'
import {
  applyPlacePurchase,
  applyVerifiedVisit,
  equipOutfit,
  hasBadge,
  listUnlockedBadges,
  listUnlockedOutfits,
  rewardNote,
  toggleWardrobeItem,
  unequipOutfit,
} from './rewards'
import { mixedSetBlockReason } from './wardrobe'

const NOW = 1_700_000_000_000

describe('map rewards', () => {
  it('grants first-purchase badge and outfits once', () => {
    const place = getPlaceById('place-kyo-1') ?? TERMINAL_CATALOG[0]
    const state = createInitialState(NOW)
    const first = applyPlacePurchase(state, place, 'approved', 'evt-1')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.state.unlockedBadgeIds.length).toBeGreaterThan(0)
    expect(first.state.unlockedOutfitIds).toContain(OUTFIT_SHINOBI)

    const second = applyPlacePurchase(first.state, place, 'approved', 'evt-1')
    expect(second.ok).toBe(false)
  })

  it('rejects declined purchases', () => {
    const place = TERMINAL_CATALOG.find((p) => p.rewardRule.kind === 'first_purchase')!
    const result = applyPlacePurchase(
      createInitialState(NOW),
      place,
      'declined',
      'evt-x',
    )
    expect(result.ok).toBe(false)
  })

  it('marks verified visits', () => {
    const place = TERMINAL_CATALOG.find((p) => p.rewardRule.kind === 'verified_visit')!
    const result = applyVerifiedVisit(createInitialState(NOW), place, 'visit-1')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.rewardEventIds).toContain('visit-1')
  })

  it('blocks mixed wardrobe sets', () => {
    let state = createInitialState(NOW)
    state = {
      ...state,
      unlockedOutfitIds: [OUTFIT_SHINOBI, ACCESSORY_FOX_MASK, OUTFIT_BARISTA_APRON],
      equippedAccessoryId: ACCESSORY_FOX_MASK,
    }
    expect(mixedSetBlockReason(state, OUTFIT_BARISTA_APRON)).toMatch(/Сначала снимите/)
    expect(equipOutfit(state, OUTFIT_BARISTA_APRON).ok).toBe(false)

    const equipped = equipOutfit(state, OUTFIT_SHINOBI)
    expect(equipped.ok).toBe(true)
    if (!equipped.ok) return
    const toggled = toggleWardrobeItem(equipped.state, OUTFIT_SHINOBI)
    expect(toggled.ok).toBe(true)
    if (!toggled.ok) return
    expect(toggled.state.equippedClothingId).toBeNull()
  })

  it('covers cancel / unavailable / list / unequip branches', () => {
    const purchasePlace =
      getPlaceById('place-kyo-1') ??
      TERMINAL_CATALOG.find((p) => p.rewardRule.kind === 'first_purchase')!
    const visitPlace = TERMINAL_CATALOG.find(
      (p) => p.rewardRule.kind === 'verified_visit',
    )!
    const state = createInitialState(NOW)

    expect(
      rewardNote(applyPlacePurchase(state, purchasePlace, 'canceled', 'c1')),
    ).toMatch(/отменена/i)
    expect(
      applyPlacePurchase(
        state,
        { ...purchasePlace, terminalStatus: 'unavailable' },
        'approved',
        'u1',
      ).ok,
    ).toBe(false)
    expect(
      applyPlacePurchase(state, visitPlace, 'approved', 'wrong-rule').ok,
    ).toBe(false)
    expect(
      applyVerifiedVisit(
        state,
        { ...visitPlace, terminalStatus: 'maintenance' },
        'v-maint',
      ).ok,
    ).toBe(false)
    expect(applyVerifiedVisit(state, purchasePlace, 'v-wrong').ok).toBe(false)

    const granted = applyPlacePurchase(state, purchasePlace, 'approved', 'g1')
    expect(granted.ok).toBe(true)
    if (!granted.ok) return
    const badgeId =
      purchasePlace.rewardRule.kind === 'first_purchase'
        ? purchasePlace.rewardRule.badgeId
        : purchasePlace.badgeId!
    expect(hasBadge(granted.state, badgeId)).toBe(true)
    expect(listUnlockedBadges(granted.state).length).toBeGreaterThan(0)
    expect(granted.state.unlockedOutfitIds).toContain(OUTFIT_SHINOBI)
    expect(listUnlockedOutfits(granted.state).length).toBeGreaterThan(0)

    const withAcc = {
      ...granted.state,
      unlockedOutfitIds: [...granted.state.unlockedOutfitIds, ACCESSORY_FOX_MASK],
    }
    const acc = equipOutfit(withAcc, ACCESSORY_FOX_MASK)
    expect(acc.ok).toBe(true)
    if (!acc.ok) return
    expect(acc.state.equippedAccessoryId).toBe(ACCESSORY_FOX_MASK)
    expect(unequipOutfit(acc.state, ACCESSORY_FOX_MASK).equippedAccessoryId).toBeNull()
    expect(unequipOutfit(acc.state).equippedClothingId).toBeNull()
    expect(unequipOutfit(acc.state, 'missing-item').equippedAccessoryId).toBe(
      ACCESSORY_FOX_MASK,
    )
    expect(toggleWardrobeItem(state, 'missing').ok).toBe(false)
  })
})
